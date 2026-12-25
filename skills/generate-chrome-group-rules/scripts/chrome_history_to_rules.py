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
from ipaddress import ip_address
from pathlib import Path
from urllib.parse import urlparse

try:
    import tldextract
except ImportError as error:  # pragma: no cover - exercised by the CLI environment
    raise SystemExit(
        "Missing dependency 'tldextract'. Install it with: "
        "python3 -m pip install -r skills/generate-chrome-group-rules/requirements.txt"
    ) from error


CHROME_EPOCH_OFFSET_SECONDS = 11644473600
DOMAIN_EXTRACTOR = tldextract.TLDExtract(
    suffix_list_urls=(),
    include_psl_private_domains=True,
)


def is_local_host(domain: str) -> bool:
    host = domain.lower()
    if host == "localhost" or host.endswith(".localhost"):
        return True
    try:
        return ip_address(host).is_private
    except ValueError:
        return False


CATEGORY_RULES = [
    (
        "AI 平台",
        "purple",
        (
            "openai", "chatgpt", "anthropic", "claude", "gemini", "perplexity",
            "deepseek", "huggingface", "replicate", "groq", "coze", "minimax",
            "modelhub", "model hub", "volcengine", "火山方舟", "即梦", "可灵",
            "kling", "mimo", "豆包", "llm", "token plan", "new api", "aihot",
        ),
    ),
    (
        "编码助手",
        "green",
        ("cursor", "codex", "copilot", "codeium", "windsurf", "trae", "v0.dev"),
    ),
    (
        "代码仓库",
        "green",
        ("github", "gitlab", "gitea", "bitbucket", "coding.net", "sourcegraph"),
    ),
    ("本地开发", "cyan", is_local_host),
    (
        "开发工具",
        "blue",
        (
            "stackoverflow", "stackblitz", "codesandbox", "npmjs", "pypi", "docker",
            "kubernetes", "developer", "developers", "documentation", " docs", "api docs",
            "vue", "react", "typescript", "ant design", "tailwind", "terminal", "termio",
        ),
    ),
    (
        "云服务",
        "cyan",
        (
            "aws", "amazonaws", "aliyun", "cloudflare", "grafana", "prometheus",
            "argocd", "kibana", "sentry", "datadog", "vercel", "netlify", "firebase",
            "supabase", "console.cloud", "dashboard", "仪表盘", "modelarts",
        ),
    ),
    (
        "工作协作",
        "green",
        (
            "notion", "slack", "feishu", "larksuite", "atlassian", "jira", "confluence",
            "linear", "trello", "asana", "figma", "miro", "office", "teams", "zoom",
            "飞书", "企业", "report", "spreadsheet", "document",
        ),
    ),
    (
        "邮件",
        "red",
        ("gmail", "mail.google", "outlook", "live.com", "mail.", "icloud.com", "邮件"),
    ),
    (
        "搜索",
        "yellow",
        ("google", "baidu", "bing", "duckduckgo", "kagi", "搜索"),
    ),
    (
        "社交 / 社区",
        "pink",
        (
            "twitter", "x.com", "weibo", "reddit", "zhihu", "xiaohongshu", "linkedin",
            "facebook", "instagram", "forum", "community", "论坛", "社区", "哈啦板",
            "linux.do",
        ),
    ),
    (
        "视频",
        "orange",
        (
            "youtube", "bilibili", "netflix", "iqiyi", "youku", "vimeo", "twitch",
            "douyin", "tiktok", "video", "影视", "直播",
        ),
    ),
    (
        "游戏",
        "orange",
        ("steam", "epicgames", "battle.net", "battlenet", "blizzard", "xbox", "playstation", "游戏", "diablo", "tft", "英雄联盟"),
    ),
    (
        "消费 / 购物",
        "yellow",
        (
            "taobao", "tmall", "jd.com", "amazon", "ebay", "pinduoduo", "smzdm",
            "shop", "store", "购物", "购买", "商城", "小店",
        ),
    ),
    (
        "支付 / 账号",
        "grey",
        (
            "paypal", "alipay", "stripe", "bank", "wallet", "account", "accounts",
            "login", "sign in", "登录", "账号", "账户", "passport", "auth", "oauth",
        ),
    ),
    (
        "政务 / 公共服务",
        "grey",
        ("gov.cn", "government", "政务", "公示", "公共服务", "税务", "社保"),
    ),
    (
        "阅读 / 资讯",
        "grey",
        (
            "medium", "substack", "readwise", "weread", "douban", "wikipedia", "news",
            "虎嗅", "资讯", "文章", "博客", "blog", "日报", "新闻",
        ),
    ),
    (
        "网络 / 存储",
        "cyan",
        ("nas", "router", "ikuai", "istoreos", "openwrt", "fnos", "飞牛", "群晖", "synology", "网盘", "drive"),
    ),
]

GENERIC_TITLE_PATTERNS = (
    "home", "login", "sign in", "登录", "请稍候", "just a moment", "仪表盘",
    "dashboard", "account", "账号", "管理", "index", "docs", "documentation",
)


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

    extracted = DOMAIN_EXTRACTOR(host)
    if not extracted.suffix:
        return host
    return f"{extracted.domain}.{extracted.suffix}"


def site_name(domain: str, titles: Counter[str]) -> str:
    label = domain.split(".")[0]
    if titles:
        common_title = titles.most_common(1)[0][0].strip()
        title_part = re.split(r"[-|—–·]", common_title)[0].strip()
        normalized_title = title_part.lower()
        looks_generated = bool(re.fullmatch(r"[0-9a-f_-]{6,}", normalized_title))
        is_generic = any(pattern == normalized_title for pattern in GENERIC_TITLE_PATTERNS)
        if (
            2 <= len(title_part) <= 24
            and not title_part.startswith(("http", "www"))
            and not looks_generated
            and not is_generic
        ):
            return title_part

    return label.replace("-", " ").replace("_", " ").title()


def infer_group(domain: str, titles: Counter[str]) -> tuple[str, str]:
    haystack = " ".join([domain, *(title for title, _count in titles.most_common(5))]).lower()

    for group_name, color, matcher in CATEGORY_RULES:
        if callable(matcher):
            matched = matcher(domain)
        else:
            matched = any(keyword in haystack for keyword in matcher)
        if matched:
            return group_name, color

    return "其他常用", "grey"


def consolidate_existing_rules(
    rules: list[dict[str, object]],
) -> list[dict[str, object]]:
    consolidated: list[dict[str, object]] = []

    for rule in rules:
        searchable = Counter(
            {
                str(rule.get("name", "")): 2,
                str(rule.get("groupName", "")): 1,
            }
        )
        group_name, color = infer_group(str(rule.get("pattern", "")), searchable)
        consolidated.append(
            {
                **rule,
                "groupName": group_name,
                "color": color,
            }
        )

    return consolidated


def copy_history_database(history_path: Path) -> Path:
    if not history_path.exists():
        raise FileNotFoundError(f"Chrome History database not found: {history_path}")

    temp_dir = Path(tempfile.mkdtemp(prefix="chrome-history-rules-"))
    copied_path = temp_dir / "History"
    shutil.copy2(history_path, copied_path)
    return copied_path


def load_existing_data(
    paths: list[Path],
) -> tuple[set[str], list[dict[str, object]], dict[str, object] | None]:
    patterns: set[str] = set()
    rules: list[dict[str, object]] = []
    settings: dict[str, object] | None = None

    for path in paths:
        if not path.exists():
            continue

        with path.open("r", encoding="utf-8") as handle:
            payload = json.load(handle)

        payload_rules = payload.get("rules", [])
        if not isinstance(payload_rules, list):
            raise ValueError(f"Existing rules file must contain a rules array: {path}")

        for rule in payload_rules:
            match_type = rule.get("matchType")
            pattern = str(rule.get("pattern", "")).strip().lower()
            if match_type in {"domain", "domain_suffix"} and pattern:
                patterns.add(pattern)
            rules.append(rule)

        if settings is None and isinstance(payload.get("settings"), dict):
            settings = payload["settings"]

    return patterns, rules, settings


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

    generated_group_counts = Counter(
        str(rule["groupName"]) for rule in generated
    )
    return generated, {
        "history_rows_scanned": sum(item.visits for item in stats.values()),
        "domains_scanned": len(stats),
        "rules_generated": len(generated),
        "groups_generated": len(generated_group_counts),
        "single_rule_groups": sum(
            count == 1 for count in generated_group_counts.values()
        ),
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
    parser.add_argument(
        "--merge-existing",
        action="store_true",
        help="Include existing rules and emit a replacement import instead of an incremental import.",
    )
    parser.add_argument(
        "--consolidate-existing",
        action="store_true",
        help="Reclassify merged existing rules with the same compact taxonomy.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if args.days <= 0 or args.min_visits <= 0 or args.limit <= 0:
        raise SystemExit("--days, --min-visits, and --limit must all be positive integers.")
    history_path = args.history or chrome_history_path(args.profile)
    existing_patterns, existing_rules, existing_settings = load_existing_data(args.existing_rules)
    stats = read_domain_stats(history_path, args.days)
    rules, summary = build_rules(stats, existing_patterns, args.min_visits, args.limit)

    if args.consolidate_existing and not args.merge_existing:
        raise SystemExit("--consolidate-existing requires --merge-existing.")
    merged_existing_rules = (
        consolidate_existing_rules(existing_rules)
        if args.consolidate_existing
        else existing_rules
    )
    output_rules = [*merged_existing_rules, *rules] if args.merge_existing else rules
    output_group_counts = Counter(
        str(rule.get("groupName", "")) for rule in output_rules
    )
    payload = {
        "version": 1,
        "mode": "replace" if args.merge_existing else "append",
        "rules": output_rules,
        "summary": {
            **summary,
            "rules_total": len(output_rules),
            "groups_total": len(output_group_counts),
            "single_rule_groups_total": sum(
                count == 1 for count in output_group_counts.values()
            ),
            "days": args.days,
            "min_visits": args.min_visits,
        },
    }
    if args.merge_existing and existing_settings is not None:
        payload["settings"] = existing_settings

    args.output.parent.mkdir(parents=True, exist_ok=True)
    with args.output.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)
        handle.write("\n")

    print(json.dumps({"output": str(args.output), **payload["summary"]}, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
