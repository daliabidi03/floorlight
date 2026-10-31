"""Rapport de risque sur une vraie base (RSK-02, UI-08, ADR-012 D13) : historique choisi pour
que les résultats se vérifient à la main.

253 séances jusqu'au lundi 26/10/2026 : Coca-Cola (KO) alterne 100 et 110 USD, comme le S&P 500
(5 000 et 5 500) ; Airbus (AIR) reste à 200 EUR et l'euro à 1,10 USD. Portefeuille en dollars,
sans liquidités : KO vaut 6 000 aujourd'hui (60 titres à 100), AIR 4 000. Le portefeuille alterne
donc entre 10 000 et 10 600 USD : +6 %, puis -5,660377 %.
"""

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, event, text

from app.core.config import Settings
from app.domain.candles import Candle
from app.domain.synthetic_history import business_days_before
from app.main import create_app
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history
from tests.integration.conftest import FIXED_NOW

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
REPORT = "/internal/v1/risk/report"
INTERNAL = {"Authorization": f"Bearer {SERVICE_TOKEN}"}
TODAY = date(2026, 10, 27)
SESSIONS = 253
SEEDED = ("KO", "SPX", "AIR", "EURUSD", "SX5E", "UST-2031", "JPM", "7203", "USDJPY")


def alternating(low: str, high: str) -> list[Decimal]:
    """Bas, haut, bas… en finissant sur le bas (séance d'indice pair)."""
    return [Decimal(low) if index % 2 == 0 else Decimal(high) for index in range(SESSIONS)]


def constant(value: str, count: int = SESSIONS) -> list[Decimal]:
    return [Decimal(value)] * count


def seed(engine: Engine, symbol: str, closes: list[Decimal]) -> None:
    days = business_days_before(TODAY, len(closes))
    candles = [
        Candle(
            open_time=datetime(day.year, day.month, day.day, tzinfo=UTC),
            open=close,
            high=close,
            low=close,
            close=close,
            volume=1_000,
        )
        for day, close in zip(days, closes, strict=True)
    ]
    CandleRepository(engine).replace_history(symbol, candles, "SYNTHETIC")


@pytest.fixture(scope="module")
def chosen_history(database_engine: Engine) -> Iterator[None]:
    """Historique choisi pour ces tests, puis l'historique synthétique remis pour les suivants."""
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM candles WHERE symbol = ANY(:symbols) AND series <> 'HISTORICAL'"),
            {"symbols": list(SEEDED)},
        )
    seed(database_engine, "KO", alternating("100", "110"))
    seed(database_engine, "SPX", alternating("5000", "5500"))
    seed(database_engine, "AIR", constant("200"))
    seed(database_engine, "EURUSD", constant("1.10"))
    seed(database_engine, "SX5E", alternating("5000", "5100"))
    seed(database_engine, "UST-2031", constant("98.5"))
    seed(database_engine, "JPM", constant("300", count=30))  # un mois et demi : trop court
    seed(database_engine, "7203", constant("3000"))
    seed(database_engine, "USDJPY", alternating("150", "165"))
    yield
    for symbol in SEEDED:
        CandleRepository(database_engine).replace_history(symbol, [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


@pytest.fixture
def engine_api(service_settings: Settings, chosen_history: None) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    app = create_app(settings)
    app.state.clock = lambda: FIXED_NOW
    with TestClient(app) as client:
        yield client


def report(api: TestClient, currency: str, cash: str, **holdings: tuple[str, str]) -> Any:
    response = api.post(
        REPORT,
        json={
            "referenceCurrency": currency,
            "cash": cash,
            "holdings": [
                {"symbol": symbol, "quantity": quantity, "value": value}
                for symbol, (quantity, value) in holdings.items()
            ],
        },
        headers=INTERNAL,
    )
    assert response.status_code == 200, response.text
    return response.json()


class TestCompleteReport:
    def test_portfolio_indicators_match_the_hand_calculation(self, engine_api: TestClient) -> None:
        body = report(engine_api, "USD", "0", KO=("60", "6000"), AIR=("20", "4000"))

        assert body["status"] == "COMPLETE"
        assert body["confidence"] == 0.95
        assert body["horizonDays"] == 1
        assert body["observations"] == 252
        assert body["lastDay"] == "2026-10-26"
        portfolio = body["portfolio"]
        # Retour au point de départ : 10 000 → 10 000
        assert portfolio["periodReturn"] == pytest.approx(0.0)
        # Sommet 10 600, creux 10 000 : 600 / 10 600 = 5,660377 %
        assert portfolio["maxDrawdown"] == pytest.approx(0.05660377, abs=1e-8)
        # Écarts à la moyenne ±0,0583019 ; √(252 x 0,0583019² / 251) x √252 = 0,927356
        assert portfolio["annualizedVolatility"] == pytest.approx(0.927356, abs=1e-6)
        # Deux points seulement : β = (6 % + 5,660377 %) / (10 % + 9,090909 %) = 0,610782
        assert portfolio["beta"] == pytest.approx(0.610782, abs=1e-6)

    def test_a_replayed_day_only_sees_the_closes_known_before_it(
        self, engine_api: TestClient
    ) -> None:
        # Clients de démonstration rejoués (ADR-017) : le risque du 01/10/2026 ignore la suite
        as_of = date(2026, 10, 1)
        response = engine_api.post(
            REPORT,
            json={
                "referenceCurrency": "USD",
                "cash": "0",
                "holdings": [{"symbol": "KO", "quantity": "60", "value": "6000"}],
                "asOf": as_of.isoformat(),
            },
            headers=INTERNAL,
        )
        latest = report(engine_api, "USD", "0", KO=("60", "6000"))

        assert response.status_code == 200
        assert response.json()["lastDay"] < as_of.isoformat()
        assert latest["lastDay"] > as_of.isoformat()

    def test_the_three_var_methods_with_95_percent_and_one_day(
        self, engine_api: TestClient
    ) -> None:
        body = report(engine_api, "USD", "0", KO=("60", "6000"), AIR=("20", "4000"))

        losses = {line["method"]: line for line in body["portfolio"]["losses"]}
        assert set(losses) == {"HISTORICAL", "PARAMETRIC", "MONTE_CARLO"}
        # Historique : 13 pires journées sur 252 (⌈12,6⌉), toutes à -5,660377 % de 10 000 USD
        assert losses["HISTORICAL"]["valueAtRisk"] == pytest.approx(566.0377, abs=1e-3)
        assert losses["HISTORICAL"]["expectedShortfall"] == pytest.approx(566.0377, abs=1e-3)
        for line in losses.values():
            assert line["valueAtRisk"] > 0
            assert line["expectedShortfall"] >= line["valueAtRisk"]
        assert body["simulations"] == 10_000

    def test_positions_exposure_and_correlations(self, engine_api: TestClient) -> None:
        body = report(engine_api, "USD", "0", KO=("60", "6000"), AIR=("20", "4000"))

        exposure = body["exposure"]
        assert exposure["totalValue"] == 10_000
        assert exposure["grossExposure"] == pytest.approx(1.0)
        assert exposure["herfindahlIndex"] == pytest.approx(0.52)  # 0,6² + 0,4²
        positions = {position["symbol"]: position for position in body["positions"]}
        assert positions["KO"]["weight"] == pytest.approx(0.6)
        assert positions["KO"]["beta"] == pytest.approx(1.0)  # mêmes mouvements que l'indice
        assert positions["AIR"]["annualizedVolatility"] == 0.0  # cours et taux constants
        assert body["correlations"]["symbols"] == ["KO", "AIR"]
        assert body["correlations"]["matrix"] == [[1.0, None], [None, None]]
        assert body["benchmark"] == {
            "symbol": "SPX",
            "name": body["benchmark"]["name"],
            "isClosestAvailable": False,
        }
        assert body["hasSyntheticHistory"] is True
        assert "SYNTHETIC" in [source["code"] for source in body["sources"]]
        # Diversification (F-RSK-12) : 1 / 0,52 = 1,923 positions → 50 x 0,1923 = 9,615 ;
        # une classe : 0 ; corrélation inconnue (Airbus ne bouge pas) : 0 → 10, faible
        diversification = body["diversification"]
        assert diversification["score"] == 10
        assert diversification["level"] == "LOW"
        assert diversification["averageCorrelation"] is None
        assert body["largestPosition"] == {"symbol": "KO", "shareOfInvested": pytest.approx(0.6)}

    def test_the_risk_free_rate_is_the_policy_rate_of_the_currency(
        self, engine_api: TestClient, database_engine: Engine
    ) -> None:
        with database_engine.connect() as connection:
            latest = connection.execute(
                text(
                    "SELECT value FROM macro_indicators WHERE zone = 'US' AND kind = 'POLICY_RATE'"
                    " ORDER BY period_end DESC LIMIT 1"
                )
            ).scalar_one()

        body = report(engine_api, "USD", "0", KO=("60", "6000"))

        assert body["riskFreeRate"]["zone"] == "US"
        assert body["riskFreeRate"]["rate"] == pytest.approx(float(latest))
        # La source du taux est citée avec les autres, nom et licence compris
        cited = {source["code"]: source for source in body["sources"]}
        assert cited[body["riskFreeRate"]["source"]]["licence"]


class TestCurrencies:
    def test_a_yen_stock_moves_in_dollars_with_the_exchange_rate(
        self, engine_api: TestClient
    ) -> None:
        # Toyota reste à 3 000 JPY ; 1 USD = 150 puis 165 JPY : en dollars, -9,090909 % puis +10 %
        # écarts ±0,0954545 → √(252 x 0,0954545² / 251) x √252 = 1,518309
        in_dollars = report(engine_api, "USD", "0", **{"7203": ("100", "2000")})
        in_yen = report(engine_api, "JPY", "0", **{"7203": ("100", "300000")})

        assert in_dollars["positions"][0]["annualizedVolatility"] == pytest.approx(
            1.518309, abs=1e-6
        )
        assert in_yen["positions"][0]["annualizedVolatility"] == 0.0
        assert in_yen["benchmark"]["symbol"] == "SPX"
        assert in_yen["benchmark"]["isClosestAvailable"] is True

    def test_a_euro_portfolio_is_measured_against_the_euro_stoxx_50(
        self, engine_api: TestClient
    ) -> None:
        body = report(engine_api, "EUR", "1000", AIR=("20", "4000"))

        assert body["positions"][0]["annualizedVolatility"] == 0.0  # 200 EUR chaque jour
        assert body["benchmark"]["symbol"] == "SX5E"
        assert body["benchmark"]["isClosestAvailable"] is False

    def test_a_pound_portfolio_uses_the_closest_index(self, engine_api: TestClient) -> None:
        body = report(engine_api, "GBP", "1000")

        assert body["benchmark"] == {
            "symbol": "SX5E",
            "name": body["benchmark"]["name"],
            "isClosestAvailable": True,
        }


class TestPartialReports:
    def test_cash_only_has_no_position_and_no_concentration(self, engine_api: TestClient) -> None:
        body = report(engine_api, "USD", "5000")

        assert body["status"] == "NO_POSITION"
        assert body["portfolio"] is None
        assert body["exposure"]["grossExposure"] == 0.0
        assert body["exposure"]["herfindahlIndex"] is None

    def test_a_short_history_is_said_rather_than_guessed(self, engine_api: TestClient) -> None:
        body = report(engine_api, "USD", "0", JPM=("10", "3000"))

        assert body["status"] == "HISTORY_TOO_SHORT"
        assert body["observations"] == 29
        assert body["portfolio"] is None
        assert body["positions"][0]["weight"] == 1.0
        assert body["positions"][0]["annualizedVolatility"] is None

    def test_a_bond_shows_its_duration_and_rate_sensitivity(self, engine_api: TestClient) -> None:
        body = report(engine_api, "USD", "0", **{"UST-2031": ("100", "9850")})

        bond = body["positions"][0]["bond"]
        assert 4 < bond["modifiedDuration"] < bond["macaulayDuration"] < 5
        assert bond["dv01"] == pytest.approx(bond["modifiedDuration"] * 9850 * 0.0001)
        assert bond["rateShockLoss"] == pytest.approx(bond["dv01"] * 100)
        assert body["bonds"]["modifiedDuration"] == pytest.approx(bond["modifiedDuration"])


class TestBeforeAndAfter:
    def test_an_envisaged_purchase_is_measured_before_and_after(
        self, engine_api: TestClient
    ) -> None:
        # Avant : 6 000 USD de Coca-Cola et 4 000 de liquidités ; après : 4 000 USD d'Airbus achetés
        response = engine_api.post(
            "/internal/v1/risk/compare",
            json={
                "referenceCurrency": "USD",
                "before": {
                    "cash": "4000",
                    "holdings": [{"symbol": "KO", "quantity": "60", "value": "6000"}],
                },
                "after": {
                    "cash": "0",
                    "holdings": [
                        {"symbol": "KO", "quantity": "60", "value": "6000"},
                        {"symbol": "AIR", "quantity": "20", "value": "4000"},
                    ],
                },
            },
            headers=INTERNAL,
        )

        assert response.status_code == 200, response.text
        body = response.json()
        alone = report(engine_api, "USD", "0", KO=("60", "6000"), AIR=("20", "4000"))
        # « Après » est exactement le rapport de la composition d'après
        assert body["after"]["portfolio"] == alone["portfolio"]
        # Airbus ne bouge pas (200 EUR, 1,10 USD) : remplacer des liquidités par Airbus ne change
        # pas le risque ; l'exposition passe de 60 % à 100 %
        assert body["before"]["exposure"]["grossExposure"] == pytest.approx(0.6)
        assert body["after"]["exposure"]["grossExposure"] == pytest.approx(1.0)
        before_var = body["before"]["portfolio"]["losses"][0]["valueAtRisk"]
        assert body["after"]["portfolio"]["losses"][0]["valueAtRisk"] == pytest.approx(before_var)


class TestAccess:
    def test_the_route_needs_the_service_token(self, engine_api: TestClient) -> None:
        response = engine_api.post(REPORT, json={"referenceCurrency": "USD", "cash": "0"})
        assert response.status_code == 401

    def test_an_unknown_instrument_is_refused(self, engine_api: TestClient) -> None:
        response = engine_api.post(
            REPORT,
            json={
                "referenceCurrency": "USD",
                "cash": "0",
                "holdings": [{"symbol": "NOPE", "quantity": "1", "value": "10"}],
            },
            headers=INTERNAL,
        )
        assert response.status_code == 404
        assert response.json()["code"] == "INSTRUMENT_NOT_FOUND"


class TestPerformance:
    """Courbe de valeur (UI-05, F-PRF-01 à 03) : jeudi 22/10, 10 000 USD ; vendredi 23/10, 10 KO
    achetées à 110 (liquidités 8 900) ; KO clôture à 110 le 23 et à 100 le lundi 26."""

    PERFORMANCE = "/internal/v1/performance"

    def performance(
        self,
        api: TestClient,
        currency: str,
        states: list[dict[str, Any]],
        opening_value: str = "10000",
    ) -> Any:
        response = api.post(
            self.PERFORMANCE,
            json={"referenceCurrency": currency, "openingValue": opening_value, "states": states},
            headers=INTERNAL,
        )
        assert response.status_code == 200, response.text
        return response.json()

    def test_the_curve_values_each_working_day_at_its_close(self, engine_api: TestClient) -> None:
        body = self.performance(
            engine_api,
            "USD",
            [
                {"day": "2026-10-22", "cash": "10000", "holdings": []},
                {
                    "day": "2026-10-23",
                    "cash": "8900",
                    "holdings": [{"symbol": "KO", "quantity": "10"}],
                },
            ],
        )

        # 22 : 10 000 ; 23 : 8 900 + 10 x 110 ; 26 : 8 900 + 10 x 100 ; 27 : dernière clôture (26)
        assert [(point["day"], point["value"]) for point in body["points"]] == [
            ("2026-10-22", 10_000.0),
            ("2026-10-23", 10_000.0),
            ("2026-10-26", 9_900.0),
            ("2026-10-27", 9_900.0),
        ]
        returns = {line["period"]: line for line in body["returns"]}
        # Depuis le début : 9 900 / 10 000 - 1 = -1 % ; un jour : 9 900 / 9 900 - 1 = 0
        assert returns["SINCE_START"]["simpleReturn"] == pytest.approx(-0.01)
        assert returns["ONE_DAY"]["simpleReturn"] == pytest.approx(0.0)
        assert returns["ONE_MONTH"]["isSinceStart"] is True
        # S&P 500 ramené à 10 000 le 22 (5 000) : 11 000 le 23 (5 500), 10 000 ensuite
        assert body["benchmark"]["symbol"] == "SPX"
        assert [point["value"] for point in body["benchmarkPoints"]] == pytest.approx(
            [10_000.0, 11_000.0, 10_000.0, 10_000.0]
        )
        assert body["hasSyntheticHistory"] is True

    def test_a_foreign_holding_is_converted_at_the_rate_of_each_day(
        self, engine_api: TestClient
    ) -> None:
        body = self.performance(
            engine_api,
            "USD",
            [{"day": "2026-10-26", "cash": "0", "holdings": [{"symbol": "AIR", "quantity": "5"}]}],
        )

        # 5 Airbus x 200 EUR x 1,10 USD = 1 100 USD
        assert body["points"][0]["value"] == pytest.approx(1_100.0)

    def test_the_first_day_costs_count_from_the_value_at_opening(
        self, engine_api: TestClient
    ) -> None:
        # Ouvert le 22 avec 10 000 ; 10 de frais le jour même : 9 990 en fin de journée
        body = self.performance(
            engine_api, "USD", [{"day": "2026-10-22", "cash": "9990", "holdings": []}]
        )

        returns = {line["period"]: line for line in body["returns"]}
        # Depuis l'ouverture : 9 990 / 10 000 - 1 = -0,1 %, départ à 10 000
        assert returns["SINCE_START"]["startValue"] == pytest.approx(10_000.0)
        assert returns["SINCE_START"]["simpleReturn"] == pytest.approx(-0.001)
        # L'indice n'a pas de valeur d'ouverture : il part de sa clôture du premier jour
        assert body["benchmarkPoints"][0]["value"] == pytest.approx(9_990.0)

    def test_an_empty_journal_is_refused(self, engine_api: TestClient) -> None:
        response = engine_api.post(
            self.PERFORMANCE,
            json={"referenceCurrency": "USD", "openingValue": "10000", "states": []},
            headers=INTERNAL,
        )

        assert response.status_code == 400
        assert response.json()["code"] == "VALIDATION_FAILED"


class TestBatch:
    """Veille du marché (ADR-012 D17) : plusieurs portefeuilles en un appel, historique partagé."""

    BATCH = "/internal/v1/risk/reports"

    def batch(self, api: TestClient, portfolios: list[dict[str, Any]], **extra: Any) -> Any:
        response = api.post(self.BATCH, json={"portfolios": portfolios, **extra}, headers=INTERNAL)
        assert response.status_code == 200, response.text
        return response.json()["reports"]

    @staticmethod
    def portfolio(currency: str, cash: str, **holdings: tuple[str, str]) -> dict[str, Any]:
        return {
            "referenceCurrency": currency,
            "cash": cash,
            "holdings": [
                {"symbol": symbol, "quantity": quantity, "value": value}
                for symbol, (quantity, value) in holdings.items()
            ],
        }

    def test_each_report_of_a_batch_is_the_report_of_its_portfolio_alone(
        self, engine_api: TestClient
    ) -> None:
        reports = self.batch(
            engine_api,
            [
                self.portfolio("USD", "0", KO=("60", "6000"), AIR=("20", "4000")),
                self.portfolio("EUR", "500"),
                self.portfolio("JPY", "0", **{"7203": ("100", "300000")}),
            ],
        )

        assert reports[0] == report(engine_api, "USD", "0", KO=("60", "6000"), AIR=("20", "4000"))
        assert reports[1] == report(engine_api, "EUR", "500")
        assert reports[2] == report(engine_api, "JPY", "0", **{"7203": ("100", "300000")})

    def test_a_portfolio_cites_only_the_sources_of_its_own_series(
        self, engine_api: TestClient, database_engine: Engine
    ) -> None:
        seed_with_source(database_engine, "JPM", constant("300"), "YAHOO_FINANCE")
        try:
            reports = self.batch(
                engine_api,
                [
                    self.portfolio("USD", "0", KO=("60", "6000")),
                    self.portfolio("USD", "0", JPM=("10", "3000")),
                ],
            )
        finally:
            seed(database_engine, "JPM", constant("300", count=30))

        # Le taux sans risque (Fed de New York) est cité par les deux ; Yahoo par le second seul
        assert "YAHOO_FINANCE" not in [source["code"] for source in reports[0]["sources"]]
        assert "YAHOO_FINANCE" in [source["code"] for source in reports[1]["sources"]]

    def test_a_batch_reads_the_database_far_less_than_one_call_per_portfolio(
        self, engine_api: TestClient
    ) -> None:
        # La preuve de la baisse de charge : dix portefeuilles, une seule lecture des clôtures
        portfolios = [
            self.portfolio("USD", str(cash), KO=("60", "6000"), AIR=("20", "4000"))
            for cash in range(10)
        ]
        with counted_statements() as one_by_one:
            for portfolio in portfolios:
                engine_api.post(REPORT, json=portfolio, headers=INTERNAL)
        with counted_statements() as batched:
            self.batch(engine_api, portfolios)

        assert one_by_one.closes_read == 10
        assert batched.closes_read == 1
        assert batched.total * 4 <= one_by_one.total

    def test_a_replayed_day_applies_to_every_portfolio_of_the_batch(
        self, engine_api: TestClient
    ) -> None:
        as_of = date(2026, 10, 1)
        reports = self.batch(
            engine_api,
            [self.portfolio("USD", "0", KO=("60", "6000"))] * 2,
            asOf=as_of.isoformat(),
        )

        last_days = {item["lastDay"] for item in reports}
        assert len(last_days) == 1
        assert last_days.pop() < as_of.isoformat()

    def test_an_empty_or_oversized_batch_is_refused(self, engine_api: TestClient) -> None:
        empty = engine_api.post(self.BATCH, json={"portfolios": []}, headers=INTERNAL)
        oversized = engine_api.post(
            self.BATCH, json={"portfolios": [self.portfolio("USD", "1")] * 51}, headers=INTERNAL
        )

        assert empty.status_code == 400
        assert oversized.status_code == 400
        assert oversized.json()["code"] == "VALIDATION_FAILED"

    def test_the_route_needs_the_service_token(self, engine_api: TestClient) -> None:
        response = engine_api.post(self.BATCH, json={"portfolios": [self.portfolio("USD", "1")]})
        assert response.status_code == 401


def seed_with_source(engine: Engine, symbol: str, closes: list[Decimal], source: str) -> None:
    days = business_days_before(TODAY, len(closes))
    candles = [
        Candle(
            open_time=datetime(day.year, day.month, day.day, tzinfo=UTC),
            open=close,
            high=close,
            low=close,
            close=close,
            volume=1_000,
        )
        for day, close in zip(days, closes, strict=True)
    ]
    CandleRepository(engine).replace_history(symbol, candles, source)


@dataclass
class StatementCount:
    total: int = 0
    closes_read: int = 0


@contextmanager
def counted_statements() -> Iterator[StatementCount]:
    """Compte les requêtes SQL envoyées par tous les moteurs pendant le bloc."""
    count = StatementCount()

    def on_statement(*arguments: Any) -> None:
        statement = str(arguments[2])
        count.total += 1
        if "FROM candles" in statement and "close" in statement:
            count.closes_read += 1

    event.listen(Engine, "before_cursor_execute", on_statement)
    try:
        yield count
    finally:
        event.remove(Engine, "before_cursor_execute", on_statement)
