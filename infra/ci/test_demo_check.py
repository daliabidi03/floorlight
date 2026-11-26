"""Tests de `task demo:check` (EXT-241, partie F) : ce qu'il écrit dit ce qu'il a vu."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from demo_check import session_hours_check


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


if __name__ == "__main__":
    unittest.main()
