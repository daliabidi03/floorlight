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


def test_kept_signals_reopen_as_shown_and_only_for_their_owner(
    api: TestClient, authorization: Authorization
) -> None:
    kept = api.post(
        "/api/v1/ai/asset-analyses",
        json={"symbol": SYMBOL, "kind": "MARKET_SIGNALS"},
        headers=authorization(),
    )

    assert kept.status_code == 201, kept.text
    body = kept.json()
    assert body["assetScore"] is None
    assert body["marketSignals"]["symbol"] == SYMBOL
    listed = api.get("/api/v1/ai/asset-analyses", headers=authorization()).json()
    assert [item["id"] for item in listed] == [body["id"]]
    reopened = api.get(f"/api/v1/ai/asset-analyses/{body['id']}", headers=authorization())
    assert reopened.json() == body
    stranger = authorization(subject="00000000-0000-0000-0000-000000000099")
    hidden = api.get(f"/api/v1/ai/asset-analyses/{body['id']}", headers=stranger)
    assert (hidden.status_code, hidden.json()["code"]) == (404, "ASSET_ANALYSIS_NOT_FOUND")
    assert api.get("/api/v1/ai/asset-analyses", headers=stranger).json() == []
