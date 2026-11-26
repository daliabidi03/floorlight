"""Tests de `task demo:check` (EXT-241, partie F) : ce qu'il écrit dit ce qu'il a vu."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from datetime import date

from demo_check import history_check, session_hours_check


class SessionHoursCheckTest(unittest.TestCase):
    def test_applied_hours_are_said_applied(self) -> None:
        check = session_hours_check(is_enforced=True)
        self.assertTrue(check.is_ok)
        # Le texte suit le résultat : « ok » ne s'écrit jamais à côté de « ignorés »
        self.assertNotIn("ignorés", check.detail)
        self.assertIn("appliqués", check.detail)

    def test_ignored_hours_say_how_to_restore_them(self) -> None:
        check = session_hours_check(is_enforced=False)
        self.assertFalse(check.is_ok)
        self.assertIn("ignorés", check.detail)
        self.assertIn("MARKET_SESSION_HOURS", check.detail)


class HistoryCheckTest(unittest.TestCase):
    def test_a_history_stopped_three_weeks_ago_is_reported_with_its_day(self) -> None:
        # EXT-242 : l'historique réel s'était arrêté au 03/11 sans que rien ne le dise
        check = history_check([date(2026, 11, 3), date(2026, 11, 25)], date(2026, 11, 26))
        self.assertFalse(check.is_ok)
        self.assertIn("1 instruments sur 2", check.detail)
        self.assertIn("03/11/2026", check.detail)

    def test_two_business_days_of_delay_are_tolerated(self) -> None:
        # Jeudi 26/11 : le lundi 23/11 a 2 jours ouvrés de retard (un jour férié est admis)
        check = history_check([date(2026, 11, 23)], date(2026, 11, 26))
        self.assertTrue(check.is_ok)


if __name__ == "__main__":
    unittest.main()
