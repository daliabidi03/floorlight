"""Laboratoire des stratégies d'options sur une vraie base et un vrai Redis (FOR-04, F-OPT-01 à 04).

Historique choisi : 253 séances jusqu'au lundi 26/10/2026, Coca-Cola (KO) alterne 100 et 101 USD
en finissant à 100. Ses 252 rendements logarithmiques valent ±ln(1,01) = ±0,00995033, de moyenne
nulle : volatilité 0,00995033 · √(252/251) · √252 = 15,8271 % (F-OPT-03).
"""

import json
import math
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine, text

from app.domain.candles import Candle
from app.domain.quote import DataSource, Quote, SessionStatistics
from app.domain.synthetic_history import business_days_before
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history
from app.services.quote_channels import latest_quote_key

AuthorizationHeader = Callable[..., dict[str, str]]
EVALUATE = "/api/v1/market/option-strategies/evaluate"
LEARNER = "academy:learn"
TODAY = date(2026, 10, 27)
SESSIONS = 253
QUOTE_TIME = datetime(2026, 10, 27, 14, tzinfo=UTC)
HAND_VOLATILITY = math.log(1.01) * math.sqrt(252 / 251) * math.sqrt(252)


@pytest.fixture(scope="module")
def chosen_history(database_engine: Engine) -> Iterator[None]:
    """KO alterne 100 et 101 le temps de ces tests, puis l'historique synthétique est remis."""
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM candles WHERE symbol = 'KO' AND series <> 'HISTORICAL'")
        )
    days = business_days_before(TODAY, SESSIONS)
    closes = [Decimal(100) if index % 2 == 0 else Decimal(101) for index in range(SESSIONS)]
    CandleRepository(database_engine).replace_history(
        "KO",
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
    yield
    CandleRepository(database_engine).replace_history("KO", [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


def publish(redis: Redis, symbol: str, price: str) -> None:
    """Dernière cotation, comme le fil des prix l'enregistre."""
    amount = Decimal(price)
    quote = Quote(
        symbol=symbol,
        price=amount,
        session=SessionStatistics(amount, amount, amount, amount, 0),
        sequence=1,
        generated_at=QUOTE_TIME,
        source=DataSource.SIMULATED,
    )
    redis.set(latest_quote_key(symbol), json.dumps(quote.to_message()))


def evaluate(api: TestClient, headers: dict[str, str], **request: Any) -> Any:
    body = {"symbol": "KO", "strategy": "COVERED_CALL", "moneyness": [1.05], "days": 90} | request
    return api.post(EVALUATE, json=body, headers=headers)


@pytest.mark.usefixtures("chosen_history")
class TestCoveredCallOnCocaCola:
    def test_inputs_are_the_current_quote_one_year_volatility_and_the_policy_rate(
        self, api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
    ) -> None:
        publish(redis_client, "KO", "100.00")
        response = evaluate(api, authorization(LEARNER))

        assert response.status_code == 200, response.text
        body = response.json()
        assert body["spot"]["value"] == "100.00"
        assert body["spot"]["origin"] == "LIVE_QUOTE"
        assert body["spot"]["quoteSource"] == "SIMULATED"
        volatility = body["volatility"]
        assert volatility["value"] == pytest.approx(HAND_VOLATILITY)
        assert volatility["value"] == pytest.approx(0.158271, abs=1e-6)
        assert volatility["returnsCount"] == 252
        assert volatility["lastDay"] == "2026-10-26"
        assert volatility["isSynthetic"] is True
        assert [source["code"] for source in volatility["sources"]] == ["SYNTHETIC"]
        rate = body["rate"]
        assert rate["zone"] == "US"
        assert rate["isEntered"] is False
        assert rate["annual"] == rate["published"]
        assert rate["continuous"] == pytest.approx(math.log1p(rate["annual"]))
        assert rate["sources"]

    def test_position_is_the_share_and_a_sold_call_at_105(
        self, api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
    ) -> None:
        publish(redis_client, "KO", "100.00")
        body = evaluate(api, authorization(LEARNER)).json()

        shares, call = body["legs"]
        assert (shares["kind"], shares["side"], shares["strike"]) == ("SHARES", "LONG", None)
        assert (call["kind"], call["side"], call["strike"]) == ("CALL", "SHORT", "105.00")
        premium = Decimal(call["price"])
        assert Decimal(0) < premium < Decimal(5)
        # 100 actions à 100, moins 100 calls vendus : (100 - prime) x 100
        assert Decimal(body["setupCost"]) == ((Decimal(100) - premium) * 100).quantize(
            Decimal("0.01")
        )
        assert body["quantity"] == 100
        # Gain plafonné : (105 - 100 + prime) x 100 ; perte au pire : (100 - prime) x 100
        assert Decimal(body["maxGain"]) == pytest.approx((5 + premium) * 100, abs=Decimal("0.02"))
        assert Decimal(body["maxLoss"]) == Decimal(body["setupCost"])
        assert [Decimal(price) for price in body["breakevens"]] == [
            pytest.approx(100 - premium, abs=Decimal("0.01"))
        ]
        # Delta d'une action moins celui du call : entre 0 et 100 actions
        assert 0 < body["greeks"]["delta"] < 100
        assert body["deltaHedgeShares"] == -round(body["greeks"]["delta"])

    def test_curve_is_zero_today_at_the_current_price(
        self, api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
    ) -> None:
        publish(redis_client, "KO", "100.00")
        curve = evaluate(api, authorization(LEARNER), strategy="STRADDLE", moneyness=[1.0]).json()[
            "curve"
        ]

        assert len(curve) == 121
        prices = [point["price"] for point in curve]
        assert prices == sorted(prices)
        nearest = min(curve, key=lambda point: abs(point["price"] - 100))
        assert abs(nearest["price"] - 100) < 1
        # Le straddle au cours du jour : presque nul aujourd'hui, la prime perdue à l'échéance
        assert abs(nearest["today"]) < abs(nearest["atExpiry"])

    def test_entered_volatility_and_rate_replace_the_published_ones(
        self, api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
    ) -> None:
        publish(redis_client, "KO", "100.00")
        body = evaluate(api, authorization(LEARNER), volatility=0.3, annualRate=0.02).json()

        assert body["volatility"]["value"] == 0.3
        assert body["volatility"]["isEntered"] is True
        assert body["volatility"]["historical"] == pytest.approx(HAND_VOLATILITY)
        assert body["rate"]["annual"] == 0.02
        assert body["rate"]["isEntered"] is True
        assert body["rate"]["published"] is not None

    def test_without_a_quote_the_last_close_is_used(
        self, api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
    ) -> None:
        body = evaluate(api, authorization(LEARNER)).json()

        assert body["spot"]["origin"] == "LAST_CLOSE"
        assert body["spot"]["value"] == "100.00"
        assert body["spot"]["quoteSource"] is None


class TestRefusals:
    def test_only_shares_are_underlyings(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        response = evaluate(api, authorization(LEARNER), symbol="EURUSD")

        assert response.status_code == 422
        assert response.json()["code"] == "UNSUPPORTED_UNDERLYING"

    def test_strikes_must_go_from_low_to_high(
        self, api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
    ) -> None:
        publish(redis_client, "KO", "100.00")
        response = evaluate(
            api, authorization(LEARNER), strategy="BULL_CALL_SPREAD", moneyness=[1.1, 1.0]
        )

        assert response.status_code == 422
        assert response.json()["code"] == "INVALID_STRIKES"

    def test_bounds_and_unknown_instruments(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        assert evaluate(api, authorization(LEARNER), days=0).status_code == 400
        assert evaluate(api, authorization(LEARNER), moneyness=[2.0]).status_code == 400
        assert evaluate(api, authorization(LEARNER), symbol="NOPE").status_code == 404

    def test_the_lab_belongs_to_the_academy(
        self, api: TestClient, authorization: AuthorizationHeader
    ) -> None:
        assert evaluate(api, authorization("market:read")).status_code == 403
        listed = api.get("/api/v1/market/option-strategies", headers=authorization(LEARNER))
        assert listed.status_code == 200
        assert [shape["kind"] for shape in listed.json()][:3] == [
            "LONG_CALL",
            "LONG_PUT",
            "COVERED_CALL",
        ]
