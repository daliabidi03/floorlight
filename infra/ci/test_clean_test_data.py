"""Le nettoyage des données de test ne perce aucune protection (EXT-18, ADR-041 D1)."""

import re
import unittest
from pathlib import Path

SCRIPT = (Path(__file__).resolve().parents[1] / "scripts" / "clean_test_data.sql").read_text(
    encoding="utf-8"
)
SQL = "\n".join(line for line in SCRIPT.splitlines() if not line.startswith("--"))
APPEND_ONLY_TABLES = ("audit_logs", "executions", "portfolio_transactions", "risk_snapshots")


class CleanTestDataTest(unittest.TestCase):
    def test_no_append_only_table_is_written(self) -> None:
        for table in APPEND_ONLY_TABLES:
            self.assertNotRegex(SQL, rf"(DELETE FROM|UPDATE|TRUNCATE)\s+core\.{table}\b")

    def test_no_trigger_is_turned_off(self) -> None:
        self.assertNotIn("session_replication_role", SQL)
        self.assertNotRegex(SQL, r"DISABLE\s+TRIGGER")

    def test_demonstration_clients_are_left_out(self) -> None:
        accounts = re.findall(r"SELECT id FROM core\.users WHERE (.+);", SQL)
        self.assertEqual(len(accounts), 2)
        for condition in accounts:
            self.assertIn("NOT is_demo", condition)

    def test_what_the_seed_creates_is_kept(self) -> None:
        self.assertIn("name <> 'Tarif par arbres de décision'", SQL)
        self.assertIn("name <> 'Auto sans chargement'", SQL)
        self.assertIn("scenario <> 'RATE_SHOCK'", SQL)

    def test_everything_runs_in_one_transaction(self) -> None:
        self.assertLess(SQL.index("BEGIN;"), SQL.index("DELETE"))
        self.assertLess(SQL.rindex("DELETE"), SQL.index("COMMIT;"))


if __name__ == "__main__":
    unittest.main()
