"""Lecture de l'historique d'entraînement chez market-engine (ADR-028 D3) : forme, erreurs."""

from collections.abc import Callable

import httpx2
import pytest

from app.domain.training_data import SeriesNotFoundError, TrainingDataUnavailableError
from app.services.errors import NotFoundError, UnavailableError
from app.services.market_history_client import MarketHistoryClient, read_series

TOKEN = "jeton-de-service"  # noqa: S105 : jeton factice des tests
BODY = {
    "symbol": "KO",
    "assetClass": "EQUITY",
    "currency": "USD",
    "days": [
        {
            "day": "2026-10-29",
            "close": "70.10",
            "volume": 1200,
            "source": "YAHOO_FINANCE",
            "isObserved": True,
        },
        {
            "day": "2026-10-30",
            "close": "70.85",
            "volume": 0,
            "source": "SYNTHETIC",
            "isObserved": False,
        },
    ],
    "sources": [
        {
            "code": "SYNTHETIC",
            "name": "Synthétique",
            "url": None,
            "licence": "Modèle",
            "retrievedAt": None,
        },
        {
            "code": "YAHOO_FINANCE",
            "name": "Yahoo Finance",
            "url": "https://finance.yahoo.com",
            "licence": "Usage personnel",
            "retrievedAt": "2026-11-01T08:00:00Z",
        },
        {"code": "UNUSED", "name": "Autre", "url": None, "licence": "-", "retrievedAt": None},
    ],
}


def client_answering(handler: httpx2.MockTransport) -> MarketHistoryClient:
    return MarketHistoryClient(
        httpx2.Client(base_url="http://market-engine:8000", transport=handler), TOKEN
    )


def test_the_series_keeps_each_day_source_and_nature() -> None:
    seen: list[httpx2.Request] = []

    def answer(request: httpx2.Request) -> httpx2.Response:
        seen.append(request)
        return httpx2.Response(200, json=BODY)

    series = client_answering(httpx2.MockTransport(answer)).daily_series("KO", 2)

    assert seen[0].url.path == "/internal/v1/history/daily-closes/KO"
    assert seen[0].url.params["sessions"] == "2"
    assert seen[0].headers["Authorization"] == f"Bearer {TOKEN}"
    assert series.closes == [70.10, 70.85]
    assert series.volumes == [1200.0, 0.0]
    assert series.observed == [True, False]
    assert series.has_synthetic_days is True
    assert series.source_codes() == ["SYNTHETIC", "YAHOO_FINANCE"]
    assert [source.code for source in series.used_sources()] == ["SYNTHETIC", "YAHOO_FINANCE"]


@pytest.mark.parametrize(
    ("answer", "expected"),
    [
        (lambda _request: httpx2.Response(404, json={}), SeriesNotFoundError),
        (lambda _request: httpx2.Response(500, json={}), TrainingDataUnavailableError),
    ],
)
def test_a_refusal_says_whether_the_instrument_or_the_source_is_missing(
    answer: Callable[[httpx2.Request], httpx2.Response], expected: type[Exception]
) -> None:
    client = client_answering(httpx2.MockTransport(answer))

    with pytest.raises(expected):
        client.daily_series("KO", 2)


def test_an_unreachable_source_becomes_a_503_problem() -> None:
    def unreachable(request: httpx2.Request) -> httpx2.Response:
        raise httpx2.ConnectError("refusé", request=request)

    client = client_answering(httpx2.MockTransport(unreachable))

    with pytest.raises(UnavailableError) as problem:
        read_series(client, "KO", 2)
    assert problem.value.code == "HISTORY_UNAVAILABLE"


def test_an_unknown_instrument_becomes_a_404_problem() -> None:
    client = client_answering(httpx2.MockTransport(lambda _request: httpx2.Response(404)))

    with pytest.raises(NotFoundError) as problem:
        read_series(client, "NOPE", 2)
    assert problem.value.code == "INSTRUMENT_NOT_FOUND"
