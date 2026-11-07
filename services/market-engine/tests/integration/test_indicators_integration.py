"""Indicateurs techniques sur une vraie base : mêmes bougies que le graphique, chauffe comprise."""

from collections.abc import Callable
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.services.history_service import ensure_history

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/instruments/KO/indicators"


@pytest.fixture(autouse=True)
def history(database_engine: Engine) -> None:
    ensure_history(database_engine, date(2026, 10, 27))


def test_a_simple_average_is_the_mean_of_the_last_closes(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    candles = api.get(
        "/api/v1/market/instruments/KO/candles",
        params={"timeframe": "D1", "limit": 120},
        headers=authorization(),
    ).json()["candles"]

    body = api.get(
        ROUTE,
        params={"timeframe": "D1", "limit": 100, "specs": ["sma:20"]},
        headers=authorization(),
    ).json()

    [indicator] = body["indicators"]
    [line] = indicator["lines"]
    assert indicator["spec"] == "SMA:20"
    assert indicator["pane"] == "PRICE"
    # 20 bougies de chauffe chargées en plus : les 100 bougies affichées ont une moyenne
    assert len(line["points"]) == 100
    last_closes = [float(candle["close"]) for candle in candles[-20:]]
    assert line["points"][-1]["time"] == candles[-1]["time"]
    assert line["points"][-1]["value"] == pytest.approx(sum(last_closes) / 20)


def test_several_indicators_come_back_in_the_requested_order(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(
        ROUTE,
        params={"limit": 60, "specs": ["BOLLINGER:20:2", "RSI:14", "MACD:12:26:9", "ATR:14"]},
        headers=authorization(),
    ).json()

    kinds = [
        (item["kind"], item["pane"], [line["key"] for line in item["lines"]])
        for item in body["indicators"]
    ]
    assert kinds == [
        ("BOLLINGER", "PRICE", ["upper", "middle", "lower"]),
        ("RSI", "OWN", ["rsi"]),
        ("MACD", "OWN", ["macd", "signal", "histogram"]),
        ("ATR", "OWN", ["atr"]),
    ]
    rsi_values = [point["value"] for point in body["indicators"][1]["lines"][0]["points"]]
    assert len(rsi_values) == 60
    assert all(0 <= value <= 100 for value in rsi_values)


def test_badly_written_indicators_are_explained(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    unknown = api.get(ROUTE, params={"specs": ["VWAP:20"]}, headers=authorization())
    too_many = api.get(
        ROUTE,
        params={"specs": ["SMA:5", "SMA:10", "SMA:20", "SMA:50", "SMA:100", "SMA:150", "SMA:200"]},
        headers=authorization(),
    )
    missing = api.get(ROUTE, headers=authorization())

    assert unknown.status_code == 400
    assert unknown.json()["errors"][0]["field"] == "specs"
    assert unknown.json()["errors"][0]["message"].startswith("Indicateur inconnu : VWAP")
    assert too_many.status_code == 400
    assert missing.status_code == 400


def test_an_unknown_instrument_or_a_missing_permission_is_refused(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert (
        api.get(
            "/api/v1/market/instruments/ZZZ/indicators",
            params={"specs": ["RSI:14"]},
            headers=authorization(),
        ).status_code
        == 404
    )
    assert (
        api.get(
            ROUTE, params={"specs": ["RSI:14"]}, headers=authorization("academy:learn")
        ).status_code
        == 403
    )
