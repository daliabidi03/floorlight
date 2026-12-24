"""L'histoire de démonstration : ses réponses de quiz et ses règles, sans plateforme (NFR-07)."""

import sys
import unittest
from unittest import mock
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import seed_story
from seed_story import (
    COMPETITOR_EMAILS,
    COMPETITOR_ORDERS,
    DEFENSIVE_MIN_LINES,
    DEFENSIVE_MODEL,
    DEFICIT_PRODUCT,
    EXAMPLE_ADMIN_PRODUCT,
    EXAMPLE_BACKTEST,
    EXAMPLE_OWNER_EMAILS,
    EXAMPLE_PREFIX,
    StoryError,
    competition_period,
    competition_title,
    corrected_answers,
    defensive_model_steps,
    example_backtest_body,
    example_order_lines,
    first_guess,
    lasts_for_the_demonstration,
    price_away,
    replace_examples,
    retired_examples,
)


class SeedStoryTest(unittest.TestCase):
    def test_beginner_story_resumes_without_repeating_completed_steps(self) -> None:
        session = mock.Mock()
        responses = {
            "/api/v1/portfolios": [{"id": "demo", "name": seed_story.BEGINNER_PORTFOLIO}],
            "/api/v1/orders?portfolioId=demo": [
                {"symbol": "KO", "side": "BUY", "orderType": "MARKET", "status": "FILLED"}
            ],
            "/api/v1/me/learning-progress": {
                "courses": [
                    {
                        "level": "BEGINNER",
                        "lessons": [
                            {"lesson": {"slug": "premiere"}, "isPassed": True},
                            {"lesson": {"slug": "deuxieme"}, "isPassed": False},
                        ],
                    }
                ]
            },
        }
        session.get.side_effect = responses.__getitem__
        with (
            mock.patch.object(seed_story, "sign_in", return_value=session),
            mock.patch.object(seed_story, "place_market_order") as place_order,
            mock.patch.object(seed_story, "finish_lesson") as finish_lesson,
        ):
            seed_story.tell_beginner_story("mot-de-passe-fictif")

        session.post.assert_not_called()
        self.assertEqual(
            place_order.call_args_list,
            [
                mock.call(session, "demo", ("EURUSD", "5000", "BUY")),
                mock.call(session, "demo", ("GC", "1", "BUY")),
            ],
        )
        finish_lesson.assert_called_once_with(session, "deuxieme")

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


class DefensiveModelTest(unittest.TestCase):
    """Le portefeuille modèle de démonstration (EXT-242, R-24) : six lignes, rejouable."""

    def model(self, symbols: list[str], is_published: bool, model_id: str) -> dict[str, object]:
        return {
            "id": model_id,
            "name": DEFENSIVE_MODEL["name"],
            "isMine": True,
            "isPublished": is_published,
            "lines": [{"symbol": symbol, "weight": "0.5"} for symbol in symbols],
        }

    def test_the_model_shows_diversification(self) -> None:
        lines = DEFENSIVE_MODEL["lines"]
        self.assertTrue(5 <= len(lines) <= 8)
        self.assertEqual(sum(Decimal(line["weight"]) for line in lines), Decimal(1))
        self.assertEqual(len({line["symbol"] for line in lines}), len(lines))

    def test_the_short_model_loses_its_publication_and_a_full_one_is_created(self) -> None:
        steps = defensive_model_steps([self.model(["KO", "JPM"], True, "court")])
        self.assertEqual(steps.to_unpublish, ["court"])
        self.assertTrue(steps.needs_creation)
        self.assertEqual(steps.to_publish, [])

    def test_a_second_run_does_nothing(self) -> None:
        full = self.model(["KO", "PG", "JNJ", "WMT", "DUK", "VZ"], True, "complet")
        steps = defensive_model_steps([self.model(["KO", "JPM"], False, "court"), full])
        self.assertEqual((steps.to_unpublish, steps.to_publish), ([], []))
        self.assertFalse(steps.needs_creation)
        self.assertGreaterEqual(len(full["lines"]), DEFENSIVE_MIN_LINES)

    def test_a_full_model_left_unpublished_is_published(self) -> None:
        full = self.model(["KO", "PG", "JNJ", "WMT", "DUK", "VZ"], False, "complet")
        self.assertEqual(defensive_model_steps([full]).to_publish, ["complet"])

    def test_models_of_other_owners_are_left_alone(self) -> None:
        other = {**self.model(["KO", "JPM"], True, "autre"), "isMine": False}
        steps = defensive_model_steps([other])
        self.assertEqual(steps.to_unpublish, [])
        self.assertTrue(steps.needs_creation)


class SessionReuseTest(unittest.TestCase):
    """Une connexion par compte et par période : la limite du gateway arrêtait l'histoire (EXT-242)."""

    def setUp(self) -> None:
        seed_story._sessions.clear()

    def test_two_stories_of_one_account_sign_in_once(self) -> None:
        with mock.patch.object(seed_story, "request", return_value={"accessToken": "jeton"}) as call:
            first = seed_story.sign_in("analyste@floorlight.test", "secret")
            second = seed_story.sign_in("analyste@floorlight.test", "secret")
        self.assertIs(first, second)
        self.assertEqual(call.call_count, 1)

    def test_an_old_session_signs_in_again(self) -> None:
        with (
            mock.patch.object(seed_story, "request", return_value={"accessToken": "jeton"}) as call,
            mock.patch.object(seed_story.time, "monotonic", side_effect=[0.0, 601.0, 601.0]),
        ):
            seed_story.sign_in("trader@floorlight.test", "secret")
            seed_story.sign_in("trader@floorlight.test", "secret")
        self.assertEqual(call.call_count, 2)


class PriceWaitTest(unittest.TestCase):
    """Au démarrage, un titre sans prix reçu faisait échouer `task seed` chaque nuit."""

    def test_an_order_waits_for_the_first_price(self) -> None:
        session = mock.Mock()
        session.post.side_effect = [seed_story.StoryError("422 PRICE_UNAVAILABLE"), None]
        with mock.patch.object(seed_story.time, "sleep"):
            seed_story.post_order(session, {"symbol": "KO"})
        self.assertEqual(session.post.call_count, 2)

    def test_a_quote_not_yet_received_is_awaited(self) -> None:
        session = mock.Mock()
        session.get.side_effect = [seed_story.StoryError("404 QUOTE_NOT_FOUND"), {"price": "309.31"}]
        with mock.patch.object(seed_story.time, "sleep"):
            self.assertEqual(seed_story.first_price(session, "JPM"), "309.31")

    def test_another_quote_error_is_not_retried(self) -> None:
        session = mock.Mock()
        session.get.side_effect = seed_story.StoryError("403 FORBIDDEN")
        with self.assertRaises(StoryError):
            seed_story.first_price(session, "JPM")
        self.assertEqual(session.get.call_count, 1)

    def test_another_refusal_is_not_retried(self) -> None:
        session = mock.Mock()
        session.post.side_effect = seed_story.StoryError("422 INSUFFICIENT_CASH")
        with self.assertRaises(seed_story.StoryError):
            seed_story.post_order(session, {"symbol": "KO"})
        self.assertEqual(session.post.call_count, 1)


class ScenarioStoryTest(unittest.TestCase):
    """Une plateforme neuve n'a pas l'historique des crises réelles : on joue un scénario simulé."""

    def test_a_real_crisis_is_skipped(self) -> None:
        assets = [{"code": "ACTIONS"}]
        session = mock.Mock()
        session.get.side_effect = [
            [],
            [
                {"code": "reelle", "history": {"firstDay": "2008-09-01"}, "assets": assets},
                {"code": "krach", "history": None, "assets": assets},
            ],
        ]
        session.post.return_value = {"id": "partie"}
        seed_story.example_scenario_run(session)
        self.assertEqual(session.post.call_args_list[0].args[1], {"scenarioCode": "krach"})


class CompetitionPeriodTest(unittest.TestCase):
    """EXT-242 : « Concours de la promotion » finissait le 28/11, à « 06:27 → 06:32 »."""

    def test_a_demonstration_competition_runs_thirty_days_on_whole_hours(self) -> None:
        now = datetime(2026, 11, 26, 16, 42, 17, tzinfo=UTC)
        starts, ends = competition_period(now)
        self.assertEqual(starts, datetime(2026, 11, 26, 16, 0, tzinfo=UTC))
        self.assertEqual((starts.minute, starts.second, ends.minute, ends.second), (0, 0, 0, 0))
        self.assertGreaterEqual(ends - now, timedelta(days=30))

    def test_a_competition_is_named_after_the_month_it_starts(self) -> None:
        starts, _ = competition_period(datetime(2026, 12, 15, 10, 20, tzinfo=UTC))
        self.assertEqual(competition_title(starts), "Concours de la promotion — décembre 2026")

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
