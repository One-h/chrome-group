import importlib.util
import sys
import sqlite3
import tempfile
import time
import unittest
from collections import Counter
from pathlib import Path


SCRIPT = Path(__file__).parents[1] / "scripts" / "chrome_history_to_rules.py"
SPEC = importlib.util.spec_from_file_location("chrome_history_to_rules", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = MODULE
SPEC.loader.exec_module(MODULE)


class HistoryRulesTest(unittest.TestCase):
    def test_public_and_private_suffixes(self):
        self.assertEqual(MODULE.registrable_domain("shop.example.co.kr"), "example.co.kr")
        self.assertEqual(MODULE.registrable_domain("user.github.io"), "user.github.io")
        self.assertEqual(MODULE.registrable_domain("docs.example.co.uk"), "example.co.uk")

    def test_group_inference(self):
        self.assertEqual(MODULE.infer_group("github.com", Counter()), ("代码仓库", "green"))
        self.assertEqual(
            MODULE.infer_group("unknown-example.test", Counter()),
            ("其他常用", "grey"),
        )

    def test_local_development_uses_the_host_instead_of_title_fragments(self):
        for host in ("localhost", "app.localhost", "127.0.0.1", "::1"):
            with self.subTest(host=host):
                self.assertEqual(MODULE.infer_group(host, Counter()), ("本地开发", "cyan"))
        self.assertEqual(
            MODULE.infer_group("example.com", Counter({"localhost": 1})),
            ("其他常用", "grey"),
        )
        self.assertEqual(MODULE.infer_group("8.8.8.8", Counter()), ("其他常用", "grey"))
        self.assertEqual(
            MODULE.infer_group("localhost", Counter({"GitLab": 1})),
            ("代码仓库", "green"),
        )

    def test_generic_titles_do_not_become_rule_names(self):
        self.assertEqual(
            MODULE.site_name("example.com", Counter({"Login": 4})),
            "Example",
        )

    def test_existing_rules_can_be_consolidated(self):
        consolidated = MODULE.consolidate_existing_rules(
            [
                {
                    "name": "GitHub",
                    "matchType": "domain_suffix",
                    "pattern": "github.com",
                    "groupName": "GitHub",
                    "color": "blue",
                }
            ]
        )
        self.assertEqual(consolidated[0]["groupName"], "代码仓库")

    def test_generated_rules_use_compact_taxonomy_and_report_group_counts(self):
        now = int(time.time() * 1_000_000)
        stats = {
            "github.com": MODULE.DomainStats(
                "github.com", 12, 1, now, Counter({"GitHub": 2})
            ),
            "gitlab.com": MODULE.DomainStats(
                "gitlab.com", 10, 1, now, Counter({"GitLab": 2})
            ),
            "unknown-example.test": MODULE.DomainStats(
                "unknown-example.test", 8, 0, now, Counter({"Unique Site": 1})
            ),
        }

        rules, summary = MODULE.build_rules(stats, set(), min_visits=1, limit=10)

        self.assertEqual({rule["groupName"] for rule in rules}, {"代码仓库", "其他常用"})
        self.assertEqual(summary["groups_generated"], 2)
        self.assertEqual(summary["single_rule_groups"], 1)

    def test_reads_a_copied_history_database(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            history_path = Path(temp_dir) / "History"
            chrome_time = int(
                (time.time() + MODULE.CHROME_EPOCH_OFFSET_SECONDS) * 1_000_000
            )
            with sqlite3.connect(history_path) as connection:
                connection.executescript(
                    """
                    CREATE TABLE urls (
                        id INTEGER PRIMARY KEY,
                        url TEXT,
                        title TEXT,
                        typed_count INTEGER,
                        last_visit_time INTEGER
                    );
                    CREATE TABLE visits (
                        id INTEGER PRIMARY KEY,
                        url INTEGER,
                        visit_time INTEGER
                    );
                    """
                )
                connection.execute(
                    "INSERT INTO urls VALUES (1, ?, ?, ?, ?)",
                    ("https://docs.example.co.uk/page", "Example Docs", 1, chrome_time),
                )
                connection.executemany(
                    "INSERT INTO visits VALUES (?, 1, ?)",
                    [(1, chrome_time), (2, chrome_time)],
                )

            stats = MODULE.read_domain_stats(history_path, days=1)
            self.assertEqual(stats["example.co.uk"].visits, 2)


if __name__ == "__main__":
    unittest.main()
