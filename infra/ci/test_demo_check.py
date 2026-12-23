"""Tests de `task demo:check` (EXT-241, partie F) : ce qu'il écrit dit ce qu'il a vu."""

import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from datetime import date

from demo_check import account_checks, competition_check, history_check, session_hours_check, sessions_check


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
        self.assertIn("1 instrument sur 2", check.detail)
        self.assertIn("03/11/2026", check.detail)

    def test_two_business_days_of_delay_are_tolerated(self) -> None:
        # Jeudi 26/11 : le lundi 23/11 a 2 jours ouvrés de retard (un jour férié est admis)
        check = history_check([date(2026, 11, 23)], date(2026, 11, 26))
        self.assertTrue(check.is_ok)


class CompetitionCheckTest(unittest.TestCase):
    def test_a_competition_without_entrants_is_not_enough(self) -> None:
        # EXT-242 : « Concours de démonstration » n'avait aucun inscrit
        empty = [{"titre": "Concours de démonstration", "fin": "2026-12-04T15:10:54+00:00", "inscrits": 0}]
        self.assertFalse(competition_check(empty).is_ok)

    def test_a_running_competition_with_entrants_says_until_when(self) -> None:
        running = [
            {"titre": "Concours de la promotion — décembre 2026", "fin": "2026-12-27T18:00:00+00:00", "inscrits": 5}
        ]
        check = competition_check(running)
        self.assertTrue(check.is_ok)
        self.assertIn("27/12/2026 à 18:00", check.detail)


class SessionsCheckTest(unittest.TestCase):
    def test_demo_check_closes_only_the_session_it_opened(self) -> None:
        with (
            patch("demo_check.demo_password", return_value="mot-de-passe-de-test"),
            patch("demo_check.DEMO_ACCOUNTS", {"Admin (démo)": "admin@example.test"}),
            patch("demo_check.http", side_effect=[200, 204]) as http,
        ):
            self.assertTrue(account_checks()[0].is_ok)

        self.assertEqual([call.args[:2] for call in http.call_args_list], [
            ("POST", "/api/v1/auth/login"),
            ("POST", "/api/v1/auth/logout"),
        ])
        self.assertIs(http.call_args_list[0].kwargs["opener"], http.call_args_list[1].kwargs["opener"])

    def test_a_long_session_list_is_reported_with_the_account(self) -> None:
        # V-30 : 978 sessions ouvertes sur l'administrateur de démonstration
        check = sessions_check({"Admin (démo)": 978, "Trader (démo)": 3})
        self.assertFalse(check.is_ok)
        self.assertIn("Admin (démo) 978", check.detail)
        self.assertNotIn("Trader", check.detail)

    def test_short_lists_are_fine(self) -> None:
        self.assertTrue(sessions_check({"Trader (démo)": 3}).is_ok)


if __name__ == "__main__":
    unittest.main()
