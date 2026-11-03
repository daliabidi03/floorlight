"""Laboratoire de la couverture sur une vraie base (FOR-04, F-STR-05, F-STR-06).

Historique choisi : 253 séances jusqu'au lundi 26/10/2026. PepsiCo (PEP) alterne 100 et 101 USD ;
Coca-Cola (KO) part de 50 et bouge chaque jour de 0,6 fois le rendement de PEP. Le ratio de
couverture vaut donc exactement 0,6 et la corrélation 1. Le jour du milieu (séance 126, paire),
PEP vaut 100 : pour 10 000 USD de KO, 0,6 x 10 000 / 100 = 60 PEP à vendre. Bank of America
(BAC) n'a que 100 séances : trop peu pour estimer puis vérifier.
"""

import itertools
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.candles import Candle
from app.domain.synthetic_history import business_days_before
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history

AuthorizationHeader = Callable[..., dict[str, str]]
EVALUATE = "/api/v1/market/hedges/evaluate"
LEARNER = "academy:learn"
TODAY = date(2026, 10, 27)
SESSIONS = 253
SHORT_SESSIONS = 100
EXPOSURE_RATIO = Decimal("0.6")
SEEDED = ("KO", "PEP", "BAC")


def pep_closes() -> list[Decimal]:
    return [Decimal(100) if index % 2 == 0 else Decimal(101) for index in range(SESSIONS)]


def ko_closes() -> list[Decimal]:
    """Chaque jour, 0,6 fois le rendement de PEP."""
    pep = pep_closes()
    closes = [Decimal(50)]
    for previous, current in itertools.pairwise(pep):
        closes.append(closes[-1] * (1 + EXPOSURE_RATIO * (current / previous - 1)))
    return [close.quantize(Decimal("0.000001")) for close in closes]


def seed(engine: Engine, symbol: str, closes: list[Decimal]) -> None:
    days = business_days_before(TODAY, len(closes))
    CandleRepository(engine).replace_history(
        symbol,
        [
            Candle(
                open_time=datetime(day.year, day.month, day.day, tzinfo=UTC),
                open=close,
                high=close,
                low=close,
                close=close,
                volume=1_000,
            )
            for day, close in zip(days, closes, strict=True)
        ],
        "SYNTHETIC",
    )


@pytest.fixture(scope="module")
def chosen_history(database_engine: Engine) -> Iterator[None]:
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM candles WHERE symbol = ANY(:symbols) AND series <> 'HISTORICAL'"),
            {"symbols": list(SEEDED)},
        )
    seed(database_engine, "PEP", pep_closes())
    seed(database_engine, "KO", ko_closes())
    seed(database_engine, "BAC", pep_closes()[:SHORT_SESSIONS])
    yield
    for symbol in SEEDED:
        CandleRepository(database_engine).replace_history(symbol, [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


def evaluate(api: TestClient, headers: dict[str, str], **request: Any) -> Any:
    body = {"exposureSymbol": "KO", "hedgeSymbol": "PEP", "exposureValue": "10000"} | request
    return api.post(EVALUATE, json=body, headers=headers)


@pytest.mark.usefixtures("chosen_history")
class TestCocaColaHedgedWithPepsi:
    def test_ratio_is_estimated_on_the_first_half(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        response = evaluate(api, authorization(LEARNER))

        assert response.status_code == 200, response.text
        body = response.json()
        assert body["hedgeRatio"] == pytest.approx(0.6, abs=1e-6)
        assert body["correlation"] == pytest.approx(1.0, abs=1e-6)
        assert body["inSampleEffectiveness"] == pytest.approx(1.0, abs=1e-6)
        assert body["returnsPerHalf"] == 126
        assert body["hedgeDay"] < body["verificationLastDay"]
        assert body["verificationLastDay"] == "2026-10-26"
        assert body["units"] == 60
        assert body["hedgePrice"] == "100.00"
        assert body["hedgeNotional"] == "6000.00"
        assert body["currency"] == "USD"

    def test_the_hedge_is_verified_on_the_second_half(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        body = evaluate(api, authorization(LEARNER)).json()

        # 126 rendements, 127 séances : la couverture posée le jour du milieu
        assert len(body["curve"]) == 127
        assert body["curve"][0]["day"] == body["hedgeDay"]
        assert body["curve"][0]["unhedged"] == 10_000
        assert body["curve"][0]["hedged"] == 10_000
        # KO suit PEP à 0,6 : la couverture efface presque tout le risque
        assert body["varianceReduction"] > 0.99
        assert body["hedged"]["volatility"] < body["unhedged"]["volatility"] / 10
        assert Decimal(body["hedged"]["worstDay"]) > Decimal(body["unhedged"]["worstDay"])
        assert [source["code"] for source in body["sources"]] == ["SYNTHETIC"]
        assert body["isSynthetic"] is True


class TestRefusals:
    @pytest.mark.usefixtures("chosen_history")
    def test_a_short_common_history_is_refused(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        response = evaluate(api, authorization(LEARNER), hedgeSymbol="BAC")

        assert response.status_code == 422
        assert response.json()["code"] == "HISTORY_TOO_SHORT"

    def test_rules_of_the_hedge(self, api: TestClient, authorization: AuthorizationHeader) -> None:
        learner = authorization(LEARNER)
        codes = {
            "CURRENCY_MISMATCH": evaluate(api, learner, hedgeSymbol="AIR"),
            "UNTRADABLE_INSTRUMENT": evaluate(api, learner, hedgeSymbol="SPX"),
            "SAME_INSTRUMENT": evaluate(api, learner, hedgeSymbol="KO"),
        }
        for code, response in codes.items():
            assert response.status_code == 422, code
            assert response.json()["code"] == code

    def test_bounds_and_permission(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        assert evaluate(api, authorization(LEARNER), exposureValue="10").status_code == 400
        assert evaluate(api, authorization(LEARNER), hedgeSymbol="NOPE").status_code == 404
        assert evaluate(api, authorization("market:read")).status_code == 403
