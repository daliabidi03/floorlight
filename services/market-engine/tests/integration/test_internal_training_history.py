"""Clôtures quotidiennes lues par ai-service pour entraîner ses modèles (ADR-028 D3)."""

from collections.abc import Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import cast

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.config import Settings
from app.domain.candles import Candle
from app.domain.synthetic_history import business_days_before
from app.main import create_app
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
HEADERS = {"Authorization": f"Bearer {SERVICE_TOKEN}"}
ROUTE = "/internal/v1/history/daily-closes"
TODAY = date(2026, 10, 27)
SESSIONS = 30


@pytest.fixture
def internal_api(service_settings: Settings) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    with TestClient(create_app(settings)) as client:
        yield client


@pytest.fixture(scope="module")
def known_history(database_engine: Engine) -> Iterator[list[date]]:
    """MSFT : 30 séances de clôtures 100, 101, 102… en historique synthétique."""
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM candles WHERE symbol = 'MSFT' AND series <> 'HISTORICAL'")
        )
    days = business_days_before(TODAY, SESSIONS)
    CandleRepository(database_engine).replace_history(
        "MSFT",
        [
            Candle(
                open_time=datetime(day.year, day.month, day.day, tzinfo=UTC),
                open=Decimal(100 + index),
                high=Decimal(100 + index),
                low=Decimal(100 + index),
                close=Decimal(100 + index),
                volume=1_000 + index,
            )
            for index, day in enumerate(days)
        ],
        "SYNTHETIC",
    )
    yield days
    CandleRepository(database_engine).replace_history("MSFT", [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


@pytest.mark.usefixtures("simulated_mode")
def test_ai_service_reads_daily_closes_with_the_source_of_each_day(
    internal_api: TestClient, known_history: list[date]
) -> None:
    response = internal_api.get(f"{ROUTE}/MSFT", params={"sessions": 10}, headers=HEADERS)

    assert response.status_code == 200
    body = response.json()
    assert body["symbol"] == "MSFT"
    assert body["assetClass"] == "EQUITY"
    assert body["currency"] == "USD"
    days = body["days"]
    # Les 10 dernières séances, de la plus ancienne à la plus récente
    assert [item["day"] for item in days] == [day.isoformat() for day in known_history[-10:]]
    expected = [Decimal(120 + index) for index in range(10)]
    assert [Decimal(item["close"]) for item in days] == expected
    assert {item["source"] for item in days} == {"SYNTHETIC"}
    # Un historique synthétique n'est pas observé : un modèle entraîné dessus le saura
    assert not any(item["isObserved"] for item in days)
    assert {source["code"] for source in body["sources"]} == {"SYNTHETIC"}


def test_the_route_is_internal_and_bounded(internal_api: TestClient) -> None:
    assert internal_api.get(f"{ROUTE}/MSFT").status_code == 401
    assert internal_api.get(f"{ROUTE}/INCONNU", headers=HEADERS).status_code == 404
    too_many = internal_api.get(f"{ROUTE}/MSFT", params={"sessions": 3000}, headers=HEADERS)
    assert too_many.status_code == 400


@pytest.mark.usefixtures("simulated_mode")
def test_the_unfinished_day_stays_out_of_the_training_history(
    internal_api: TestClient, known_history: list[date]
) -> None:
    """Une séance en cours n'a ni clôture ni volume définitifs : un modèle ne doit pas la lire."""
    last = known_history[-1]
    application = cast(FastAPI, internal_api.app)
    application.state.clock = lambda: datetime(last.year, last.month, last.day, 15, tzinfo=UTC)

    response = internal_api.get(f"{ROUTE}/MSFT", params={"sessions": 5}, headers=HEADERS)

    days = [day["day"] for day in response.json()["days"]]
    assert last.isoformat() not in days
    assert len(days) == 5
    assert days[-1] == known_history[-2].isoformat()
