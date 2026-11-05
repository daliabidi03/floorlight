"""Signaux de marché à travers l'API : régime, anomalies, comparaison, erreurs (IA-PRD-03)."""

from collections.abc import Callable

from fastapi.testclient import TestClient

from tests.integration.conftest import SYMBOL, UNAVAILABLE_SYMBOL, FakeMarketHistory

Authorization = Callable[..., dict[str, str]]


def test_an_instrument_has_its_regime_and_anomalies_without_any_trained_model(
    api: TestClient, authorization: Authorization, market_history: FakeMarketHistory
) -> None:
    response = api.get(f"/api/v1/ai/market-signals/{SYMBOL}", headers=authorization())

    assert response.status_code == 200
    body = response.json()
    assert body["symbol"] == SYMBOL
    assert body["regime"]["label"] in {
        "Hausse calme",
        "Hausse agitée",
        "Baisse calme",
        "Baisse agitée",
    }
    assert body["regimePeriods"][-1]["lastDay"] == body["lastDay"]
    comparison = body["comparison"]
    assert comparison["testedSessions"] > 0
    assert comparison["commonAnomalies"] <= comparison["forestAnomalies"]
    days = [anomaly["day"] for anomaly in body["anomalies"]]
    assert days == sorted(days, reverse=True)
    assert len(days) == (
        comparison["zscoreAnomalies"]
        + comparison["forestAnomalies"]
        - comparison["commonAnomalies"]
    )
    assert body["hasSyntheticDays"] is True
    assert body["disclaimer"].startswith("Simulation éducative")
    assert body["dataSources"]
    assert market_history.calls[-1] == (SYMBOL, 756)


def test_signals_are_kept_ten_minutes(
    api: TestClient, authorization: Authorization, market_history: FakeMarketHistory
) -> None:
    first = api.get(f"/api/v1/ai/market-signals/{SYMBOL}", headers=authorization())
    calls = len(market_history.calls)
    second = api.get(f"/api/v1/ai/market-signals/{SYMBOL}", headers=authorization())

    assert first.json() == second.json()
    assert len(market_history.calls) == calls


def test_errors_are_explained_and_the_permission_is_checked(
    api: TestClient, authorization: Authorization
) -> None:
    unknown = api.get("/api/v1/ai/market-signals/NOPE", headers=authorization())
    unavailable = api.get(
        f"/api/v1/ai/market-signals/{UNAVAILABLE_SYMBOL}", headers=authorization()
    )
    malformed = api.get("/api/v1/ai/market-signals/ko%20!", headers=authorization())
    refused = api.get(f"/api/v1/ai/market-signals/{SYMBOL}", headers=authorization("market:read"))

    assert (unknown.status_code, unknown.json()["code"]) == (404, "INSTRUMENT_NOT_FOUND")
    assert (unavailable.status_code, unavailable.json()["code"]) == (503, "HISTORY_UNAVAILABLE")
    assert malformed.status_code == 400
    assert refused.status_code == 403
