"""Historique réel lu par le générateur de clients de démonstration de core-api (ADR-017)."""

from collections.abc import Iterator
from datetime import UTC, date, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.config import Settings
from app.main import create_app
from floorlight_auth import get_access_token_verifier
from floorlight_auth.testing import TokenFactory
from tests.integration.conftest import FIXED_NOW

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
ROUTE = "/internal/v1/history/real-daily"
INTERNAL = {"Authorization": f"Bearer {SERVICE_TOKEN}"}
# Les séances de New York du mardi 01/09 au lundi 14/09/2026 : jours ouvrés, sauf le Labor Day
LABOR_DAY = date(2026, 9, 7)
SESSIONS = [
    day
    for day in (date(2026, 9, 1) + timedelta(days=offset) for offset in range(14))
    if day.weekday() < 5 and day != LABOR_DAY
]


@pytest.fixture
def engine_api(service_settings: Settings, token_factory: TokenFactory) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    app = create_app(settings)
    app.dependency_overrides[get_access_token_verifier] = token_factory.verifier
    app.state.clock = lambda: FIXED_NOW
    with TestClient(app) as client:
        yield client


@pytest.fixture
def real_sessions(database_engine: Engine) -> Iterator[None]:
    """Coca-Cola : 10 séances réelles ; Airbus : 3 seulement ; le reste de la base, synthétique."""
    rows = [
        {"symbol": symbol, "open_time": datetime(day.year, day.month, day.day, tzinfo=UTC)}
        for symbol, days in (("KO", SESSIONS), ("AIR", SESSIONS[:3]))
        for day in days
    ]
    with database_engine.begin() as connection:
        connection.execute(
            text(
                """
                INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low,
                                     close, volume, source)
                VALUES (:symbol, 'D1', 'HISTORICAL', :open_time, 90, 91, 89, 90.5, 1000,
                        'YAHOO_FINANCE')
                ON CONFLICT (symbol, timeframe, series, open_time) DO UPDATE
                SET open = 90, high = 91, low = 89, close = 90.5, volume = 1000,
                    source = 'YAHOO_FINANCE'
                """
            ),
            rows,
        )
    yield
    with database_engine.begin() as connection:
        connection.execute(
            text(
                "DELETE FROM candles WHERE source = 'YAHOO_FINANCE' AND timeframe = 'D1' "
                "AND series = 'HISTORICAL' AND symbol IN ('KO', 'AIR') "
                "AND open_time >= '2026-09-01' AND open_time < '2026-09-15'"
            )
        )


@pytest.mark.usefixtures("real_sessions")
def test_only_instruments_well_covered_by_a_real_source_are_served(engine_api: TestClient) -> None:
    response = engine_api.get(
        ROUTE, params={"from": "2026-09-01", "to": "2026-09-14"}, headers=INTERNAL
    )

    assert response.status_code == 200
    body = response.json()
    # Airbus n'a que 3 séances réelles sur les 10 du calendrier de Paris (ouvert le 07/09) : écarté
    symbols = [item["symbol"] for item in body["instruments"]]
    assert symbols == ["KO"]
    coca = body["instruments"][0]
    assert (coca["assetClass"], coca["marketCode"], coca["currency"]) == ("EQUITY", "NYSE", "USD")
    assert [item["day"] for item in coca["days"]] == [day.isoformat() for day in SESSIONS]
    assert coca["days"][0]["close"] == "90.5"
    # Mardi 01/09/2026 à New York : 09:30 → 16:00, soit 13:30 → 20:00 UTC (heure d'été)
    assert (coca["days"][0]["opensAt"], coca["days"][0]["closesAt"]) == (
        "2026-09-01T13:30:00Z",
        "2026-09-01T20:00:00Z",
    )
    assert [source["code"] for source in body["sources"]] == ["YAHOO_FINANCE"]


def test_a_synthetic_history_is_never_served(engine_api: TestClient) -> None:
    response = engine_api.get(
        ROUTE, params={"from": "2026-09-01", "to": "2026-09-14"}, headers=INTERNAL
    )

    assert response.json() == {"instruments": [], "sources": []}


def test_an_inverted_or_too_long_period_is_refused(engine_api: TestClient) -> None:
    inverted = engine_api.get(
        ROUTE, params={"from": "2026-09-14", "to": "2026-09-01"}, headers=INTERNAL
    )
    too_long = engine_api.get(
        ROUTE, params={"from": "2020-01-01", "to": "2026-09-01"}, headers=INTERNAL
    )

    assert inverted.status_code == too_long.status_code == 422
    assert inverted.json()["code"] == "INVALID_PERIOD"


def test_the_route_is_internal(engine_api: TestClient) -> None:
    response = engine_api.get(ROUTE, params={"from": "2026-09-01", "to": "2026-09-14"})

    assert response.status_code == 401
