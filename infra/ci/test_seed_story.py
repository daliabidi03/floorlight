"""L'histoire de démonstration : ses réponses de quiz et ses règles, sans plateforme (NFR-07)."""

import sys
import unittest
from datetime import UTC, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from seed_story import (
    COMPETITOR_EMAILS,
    COMPETITOR_ORDERS,
    DEFICIT_PRODUCT,
    EXAMPLE_ADMIN_PRODUCT,
    EXAMPLE_BACKTEST,
    EXAMPLE_OWNER_EMAILS,
    EXAMPLE_PREFIX,
    StoryError,
    competition_period,
    corrected_answers,
    example_backtest_body,
    example_order_lines,
    first_guess,
    lasts_for_the_demonstration,
    price_away,
    replace_examples,
    retired_examples,
)


class SeedStoryTest(unittest.TestCase):
    def test_a_beginner_ticks_the_first_choice_of_every_question(self) -> None:
        self.assertEqual(first_guess(3), [0, 0, 0])

    def test_the_second_try_uses_the_corrections_of_the_first(self) -> None:
        graded = [
            {"answerIndex": 2, "isCorrect": False},
            {"answerIndex": 0, "isCorrect": True},
        ]
        self.assertEqual(corrected_answers(graded), [2, 0])

    def test_each_competitor_has_a_different_bet(self) -> None:
        self.assertEqual(len(COMPETITOR_EMAILS), len(COMPETITOR_ORDERS))
        self.assertEqual(len({line[0] for line in COMPETITOR_ORDERS}), len(COMPETITOR_ORDERS))

    def test_the_deficit_product_has_no_loading_to_absorb_a_gap(self) -> None:
        self.assertEqual(DEFICIT_PRODUCT["expenseLoading"], "0.0000")
        self.assertEqual(DEFICIT_PRODUCT["profitLoading"], "0.0000")


EXAMPLE_PRICES = {"JPM": "300.00", "AAPL": "200.00"}


class ExamplePortfolioTest(unittest.TestCase):
    """Le portefeuille d'exemple de chaque compte qui peut trader (EXT-28, ADR-045)."""

    def test_a_pending_price_sits_a_fraction_away_from_the_price_to_the_cent(
        self,
    ) -> None:
        self.assertEqual(price_away("300.00", "0.90"), "270.00")
        self.assertEqual(price_away("233.335", "0.85"), "198.33")

    def test_the_example_has_open_and_closed_positions_and_pending_orders(self) -> None:
        lines = example_order_lines(EXAMPLE_PRICES)
        markets = [line for line in lines if line["orderType"] == "MARKET"]
        pending = [line for line in lines if line["orderType"] != "MARKET"]
        sold = {line["symbol"] for line in markets if line["side"] == "SELL"}
        self.assertEqual(sold, {"KO", "XOM"})
        self.assertEqual(
            [
                (line["orderType"], line.get("limitPrice"), line.get("stopPrice"))
                for line in pending
            ],
            [("LIMIT", "270.00", None), ("STOP", None, "170.00")],
        )
        self.assertTrue(all(line["timeInForce"] == "GTC" for line in pending))
        # Chaque ordre dit pourquoi il est passé (EXT-76), en une phrase de 280 caractères au plus
        self.assertTrue(all(0 < len(line["note"]) <= 280 for line in lines))

    def test_every_account_that_can_trade_gets_one_the_administrator_too(self) -> None:
        self.assertIn("admin@floorlight.test", EXAMPLE_OWNER_EMAILS)
        self.assertIn("trader@floorlight.test", EXAMPLE_OWNER_EMAILS)
        self.assertNotIn("analyste@floorlight.test", EXAMPLE_OWNER_EMAILS)
        self.assertEqual(len(set(EXAMPLE_OWNER_EMAILS)), len(EXAMPLE_OWNER_EMAILS))


class LivelyPagesTest(unittest.TestCase):
    """Aucune page vide pour les comptes de task seed (EXT-29)."""

    def test_what_has_a_name_is_labelled_example(self) -> None:
        self.assertTrue(EXAMPLE_BACKTEST["name"].startswith(EXAMPLE_PREFIX))
        self.assertTrue(EXAMPLE_ADMIN_PRODUCT["name"].startswith(EXAMPLE_PREFIX))

    def test_the_example_backtest_covers_two_years_or_what_the_history_allows(self) -> None:
        long_history = example_backtest_body("2000-01-03", "2026-11-06")
        short_history = example_backtest_body("2026-01-05", "2026-11-06")
        self.assertEqual(
            (long_history["firstDay"], long_history["lastDay"]), ("2024-11-06", "2026-11-06")
        )
        self.assertEqual(short_history["firstDay"], "2026-01-05")

    def test_the_example_product_has_loadings_unlike_the_deficit_one(self) -> None:
        self.assertGreater(float(EXAMPLE_ADMIN_PRODUCT["expenseLoading"]), 0)


class CompetitionPeriodTest(unittest.TestCase):
    """EXT-242 : « Concours de la promotion » finissait le 28/11, à « 06:27 → 06:32 »."""

    def test_a_demonstration_competition_runs_thirty_days_on_whole_hours(self) -> None:
        now = datetime(2026, 11, 26, 16, 42, 17, tzinfo=UTC)
        starts, ends = competition_period(now)
        self.assertEqual(starts, datetime(2026, 11, 26, 16, 0, tzinfo=UTC))
        self.assertEqual((starts.minute, starts.second, ends.minute, ends.second), (0, 0, 0, 0))
        self.assertGreaterEqual(ends - now, timedelta(days=30))

    def test_a_running_competition_is_kept_while_a_week_is_left(self) -> None:
        now = datetime(2026, 11, 26, 16, tzinfo=UTC)
        soon = {"status": "RUNNING", "endsAt": "2026-11-28T06:32:00Z"}
        # Ouvert la veille pour 31 jours : gardé, sans en ouvrir un autre à chaque `task seed`
        opened_yesterday = {"status": "RUNNING", "endsAt": "2026-12-26T18:00:00Z"}
        self.assertFalse(lasts_for_the_demonstration(soon, now))
        self.assertTrue(lasts_for_the_demonstration(opened_yesterday, now))


if __name__ == "__main__":
    unittest.main()


class ExampleReplacementTest(unittest.TestCase):
    """Les exemples exécutés hors du mode réel, retirés puis remplacés (EXT-240, ADR-107 D4)."""

    def test_each_line_names_the_portfolio_and_its_owner(self) -> None:
        listing = "p-1:o-1\np-2:o-2\n"
        self.assertEqual(retired_examples(listing), [("p-1", "o-1"), ("p-2", "o-2")])

    def test_an_empty_listing_replaces_nothing_and_touches_no_account(self) -> None:
        self.assertEqual(retired_examples(""), [])
        self.assertEqual(
            replace_examples("mot de passe", []), "aucun portefeuille d'exemple à remplacer"
        )

    def test_an_unreadable_line_stops_before_retiring_anything(self) -> None:
        with self.assertRaises(StoryError):
            retired_examples("p-1")
