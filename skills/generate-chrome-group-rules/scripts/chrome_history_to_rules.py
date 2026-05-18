#!/usr/bin/env python3
"""Generate Auto Tab Router rules from a local Chrome History database."""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sqlite3
import sys
import tempfile
import time
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import urlparse


CHROME_EPOCH_OFFSET_SECONDS = 11644473600

COMMON_COMPOUND_SUFFIXES = {
    "co.jp",
    "co.uk",
    "com.au",
    "com.br",
    "com.cn",
    "com.hk",
    "com.sg",
    "com.tw",
    "com.mx",
    "net.cn",
    "org.cn",
}

CATEGORY_RULES = [
    ("AI", "purple", ("openai", "chatgpt", "anthropic", "claude", "gemini", "perplexity", "poe", "deepseek", "huggingface", "replicate", "groq", "coze", "cursor")),
    ("开发", "blue", ("github", "gitlab", "gitea", "stackoverflow", "stackblitz", "codesandbox", "npmjs", "pypi", "docker", "kubernetes", "localhost", "127.0.0.1", "vercel", "netlify")),
    ("云服务", "cyan", ("aws", "amazonaws", "aliyun", "cloudflare", "grafana", "prometheus", "argocd", "kibana", "sentry", "datadog", "console.cloud")),
    ("工作", "green", ("notion", "slack", "feishu", "larksuite", "atlassian", "jira", "confluence", "linear", "trello", "asana", "figma", "miro")),
    ("邮件", "red", ("gmail", "mail.google", "outlook", "live.com", "mail.", "icloud.com")),
    ("搜索", "yellow", ("google", "baidu", "bing", "duckduckgo", "kagi")),
    ("社交", "pink", ("twitter", "x.com", "weibo", "reddit", "zhihu", "xiaohongshu", "linkedin", "facebook", "instagram")),
    ("视频", "orange", ("youtube", "bilibili", "netflix", "iqiyi", "youku", "vimeo", "twitch")),
    ("购物", "yellow", ("taobao", "tmall", "jd.com", "amazon", "ebay", "pinduoduo", "smzdm")),
    ("阅读", "grey", ("medium", "substack", "readwise", "weread", "douban", "wikipedia")),
]


@dataclass
class DomainStats:
    domain: str
    visits: int
    typed_count: int
    last_visit_time: int
    titles: Counter[str]


def chrome_history_path(profile: str) -> Path:
    home = Path.home()

    if sys.platform == "darwin":
        return home / "Library" / "Application Support" / "Google" / "Chrome" / profile / "History"

    if sys.platform.startswith("win"):
        local_app_data = os.environ.get("LOCALAPPDATA")
        if local_app_data:
            return Path(local_app_data) / "Google" / "Chrome" / "User Data" / profile / "History"

    return home / ".config" / "google-chrome" / profile / "History"


def cutoff_chrome_time(days: int) -> int:
    unix_cutoff = time.time() - days * 24 * 60 * 60
    return int((unix_cutoff + CHROME_EPOCH_OFFSET_SECONDS) * 1_000_000)


def normalize_host(url: str) -> str | None:
    parsed = urlparse(url)
    if parsed.scheme not in {"http", "https"}:
        return None

    host = (parsed.hostname or "").strip(".").lower()
    if not host:
        return None

    if host.startswith("www."):
        host = host[4:]

    return host


def registrable_domain(host: str) -> str:
    if host == "localhost" or re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", host):
        return host

    parts = host.split(".")
    if len(parts) <= 2:
        return host

    suffix = ".".join(parts[-2:])
    if suffix in COMMON_COMPOUND_SUFFIXES and len(parts) >= 3:
        return ".".join(parts[-3:])

    return ".".join(parts[-2:])


def site_name(domain: str, titles: Counter[str]) -> str:
    label = domain.split(".")[0]
    if titles:
        common_title = titles.most_common(1)[0][0].strip()
        title_part = re.split(r"[-|—–·]", common_title)[0].strip()
        if 2 <= len(title_part) <= 24 and not title_part.startswith(("http", "www")):
            return title_part

    return label.replace("-", " ").replace("_", " ").title()


def infer_group(domain: str, titles: Counter[str]) -> tuple[str, str]:
    haystack = " ".join([domain, *(title for title, _count in titles.most_common(5))]).lower()

    for group_name, color, keywords in CATEGORY_RULES:
        if any(keyword in haystack for keyword in keywords):
            return group_name, color

    return site_name(domain, titles), "blue"


def copy_history_database(history_path: Path) -> Path:
    if not history_path.exists():
        raise FileNotFoundError(f"Chrome History database not found: {history_path}")

    temp_dir = Path(tempfile.mkdtemp(prefix="chrome-history-rules-"))
    copied_path = temp_dir / "History"
    shutil.copy2(history_path, copied_path)
    return copied_path


def load_existing_patterns(paths: list[Path]) -> set[str]:
    patterns: set[str] = set()

    for path in paths:
        if not path.exists():
            continue

        with path.open("r", encoding="utf-8") as handle:
            payload = json.load(handle)

        for rule in payload.get("rules", []):
            match_type = rule.get("matchType")
            pattern = str(rule.get("pattern", "")).strip().lower()
            if match_type in {"domain", "domain_suffix"} and pattern:
                patterns.add(pattern)

    return patterns


def read_domain_stats(history_path: Path, days: int) -> dict[str, DomainStats]:
    copied_path = copy_history_database(history_path)
    cutoff_time = cutoff_chrome_time(days)
    stats: dict[str, DomainStats] = {}

    try:
        with sqlite3.connect(f"file:{copied_path}?mode=ro", uri=True) as conn:
            query = """
                SELECT urls.url, urls.title, urls.typed_count, urls.last_visit_time, COUNT(visits.id) AS recent_visits
                FROM urls
                JOIN visits ON visits.url = urls.id
                WHERE visits.visit_time >= ?
                GROUP BY urls.id
            """

            for url, title, typed_count, last_visit_time, recent_visits in conn.execute(query, (cutoff_time,)):
                host = normalize_host(str(url))
                if not host:
                    continue

                domain = registrable_domain(host)
                if domain not in stats:
                    stats[domain] = DomainStats(
                        domain=domain,
                        visits=0,
                        typed_count=0,
                        last_visit_time=0,
                        titles=Counter(),
                    )

                entry = stats[domain]
                entry.visits += int(recent_visits or 0)
                entry.typed_count += int(typed_count or 0)
                entry.last_visit_time = max(entry.last_visit_time, int(last_visit_time or 0))
                if title:
                    entry.titles.update([str(title)])
    finally:
        shutil.rmtree(copied_path.parent, ignore_errors=True)

    return stats


def build_rules(
    stats: dict[str, DomainStats],
    existing_patterns: set[str],
    min_visits: int,
    limit: int,
) -> tuple[list[dict[str, object]], dict[str, int]]:
    generated: list[dict[str, object]] = []
    skipped_existing = 0
    skipped_low_visit = 0
    now_ms = int(time.time() * 1000)

    ranked = sorted(
        stats.values(),
        key=lambda item: (item.visits, item.typed_count, item.last_visit_time),
        reverse=True,
    )

    for item in ranked:
        if item.visits < min_visits:
            skipped_low_visit += 1
            continue

        if item.domain in existing_patterns:
            skipped_existing += 1
            continue

        group_name, color = infer_group(item.domain, item.titles)
        priority = min(200, max(10, 50 + item.visits))

        generated.append(
            {
                "enabled": True,
                "name": site_name(item.domain, item.titles),
                "matchType": "domain_suffix",
                "pattern": item.domain,
                "groupName": group_name,
                "color": color,
                "collapse": False,
                "priority": priority,
                "createdAt": now_ms,
                "updatedAt": now_ms,
            }
        )

        if len(generated) >= limit:
            break

    return generated, {
        "domains_scanned": len(stats),
        "rules_generated": len(generated),
        "skipped_existing": skipped_existing,
        "skipped_low_visit": skipped_low_visit,
    }


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", type=Path, help="Path to a Chrome History SQLite database.")
    parser.add_argument("--profile", default="Default", help="Chrome profile name when --history is omitted.")
    parser.add_argument("--days", type=int, default=90, help="Only analyze visits from the last N days.")
    parser.add_argument("--min-visits", type=int, default=5, help="Minimum recent visits required for a generated rule.")
    parser.add_argument("--limit", type=int, default=80, help="Maximum generated rules.")
    parser.add_argument(
        "--existing-rules",
        type=Path,
        action="append",
        default=[],
        help="Existing Auto Tab Router export JSON. Can be supplied multiple times.",
    )
    parser.add_argument("--output", type=Path, default=Path("suggested-tab-rules.json"), help="Output JSON path.")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    history_path = args.history or chrome_history_path(args.profile)
    existing_patterns = load_existing_patterns(args.existing_rules)
    stats = read_domain_stats(history_path, args.days)
    rules, summary = build_rules(stats, existing_patterns, args.min_visits, args.limit)

    payload = {
        "version": 1,
        "rules": rules,
        "summary": {
            **summary,
            "days": args.days,
            "min_visits": args.min_visits,
            "history_path": str(history_path),
        },
    }

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    print(json.dumps({"output": str(args.output), **payload["summary"]}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
