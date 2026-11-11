"""Carnet d'ordres simulé sur une vraie base et un vrai Redis (EXT-75, F-TRD-14)."""

import json
from collections.abc import Callable
from datetime import UTC, datetime
from decimal import Decimal

from fastapi.testclient import TestClient
from redis import Redis

from app.domain.quote import DataSource, Quote, SessionStatistics
from app.services.quote_channels import latest_quote_key

AuthorizationHeader = Callable[..., dict[str, str]]
QUOTE_TIME = datetime(2026, 11, 11, 15, tzinfo=UTC)


def route(symbol: str) -> str:
    return f"/api/v1/market/instruments/{symbol}/order-book"


def publish(redis: Redis, symbol: str, price: str) -> None:
    amount = Decimal(price)
    quote = Quote(
        symbol=symbol,
        price=amount,
        session=SessionStatistics(
            previous_close=amount - 1,
            open=amount - Decimal("0.5"),
            high=amount + 1,
            low=amount - 2,
            volume=1200,
        ),
        sequence=1,
        generated_at=QUOTE_TIME,
        source=DataSource.SIMULATED,
    )
    redis.set(latest_quote_key(symbol), json.dumps(quote.to_message()))


def test_the_book_surrounds_the_last_price_with_what_the_model_would_fill(
    api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
) -> None:
    publish(redis_client, "KO", "70.00")

    body = api.get(route("KO"), headers=authorization()).json()

    assert body["isSimulated"] is True
    assert body["lastPrice"] == "70.00"
    assert body["priceOrigin"] == "SIMULATED"
    assert Decimal(body["bid"]) < Decimal("70") < Decimal(body["ask"])
    assert Decimal(body["spread"]) == Decimal(body["ask"]) - Decimal(body["bid"])
    asks = [Decimal(level["price"]) for level in body["asks"]]
    bids = [Decimal(level["price"]) for level in body["bids"]]
    assert asks == sorted(asks) and asks[0] >= Decimal(body["ask"])
    assert bids == sorted(bids, reverse=True) and bids[0] <= Decimal(body["bid"])
    cumulative = [Decimal(level["cumulative"]) for level in body["asks"]]
    assert cumulative == sorted(cumulative)
    # Les réglages qui ont bâti le carnet sont ceux qui exécutent les ordres des actions
    assert body["model"]["spreadBps"] == "5"
    assert body["session"] == {
        "previousClose": "69.00",
        "open": "69.50",
        "high": "71.00",
        "low": "68.00",
        "volume": 1200,
    }


def test_without_a_published_price_the_book_says_so(
    api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
) -> None:
    redis_client.delete(latest_quote_key("XOM"))

    response = api.get(route("XOM"), headers=authorization())

    assert response.status_code == 503
    assert response.json()["code"] == "PRICE_UNAVAILABLE"


def test_an_index_has_no_book_and_reading_markets_is_required(
    api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
) -> None:
    publish(redis_client, "SPX", "6000")

    index = api.get(route("SPX"), headers=authorization())
    refused = api.get(route("KO"), headers=authorization("ai:use"))

    assert index.status_code == 422
    assert index.json()["code"] == "INSTRUMENT_NOT_TRADABLE"
    assert refused.status_code == 403


def test_the_trading_guide_quotes_the_costs_in_force(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get("/api/v1/market/trading-guide", headers=authorization()).json()

    assert body["steps"][0]["title"] == "Le portefeuille et l'instrument"
    assert len(body["steps"]) == 5
    costs = {item["assetClass"]: item for item in body["costs"]}
    assert set(costs) == {"EQUITY", "BOND", "COMMODITY", "FOREX"}
    assert (costs["EQUITY"]["spreadBps"], costs["EQUITY"]["commissionBps"]) == ("5", "10")
    assert "5\u00a0%" in body["answers"][0]["answer"]
