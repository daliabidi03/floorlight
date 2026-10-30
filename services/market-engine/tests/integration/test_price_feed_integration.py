"""Fil des prix sur la vraie base et un vrai Redis : paramètres seedés, publication, reprise."""

import asyncio
import json
import time
from collections.abc import Callable
from datetime import UTC, datetime
from decimal import Decimal
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine, text

from app.core.config import Settings
from app.services.price_feed_builder import build_price_feed
from app.services.quote_channels import STATUS_KEY, latest_quote_key
from app.services.simulation_repository import SimulationRepository
from app.workers.price_feed_worker import run_price_feed
from tests.integration.catalogue_facts import CATALOGUE_SIZE

# Mardi 27/10/2026 14:00 UTC : les 6 places sont en séance.
TUESDAY_SESSION = datetime(2026, 10, 27, 14, tzinfo=UTC)
AuthorizationHeader = Callable[..., dict[str, str]]
# Démarrage du fil sur une base neuve (historique synthétique créé d'abord), puis deux ticks
FEED_START_TIMEOUT_SECONDS = 60


def test_the_migration_seeds_settings_parameters_and_curves(database_engine: Engine) -> None:
    repository = SimulationRepository(database_engine)

    settings = repository.engine_settings()
    parameters = repository.model_parameters()
    curves = repository.latest_yield_curves()

    # Nouvelle installation : Réel différé par défaut (migration 0015, ADR-010) ; les autres
    # tests changent le mode, la valeur par défaut de la colonne fait foi
    with database_engine.connect() as connection:
        default = connection.execute(
            text(
                "SELECT column_default FROM information_schema.columns "
                "WHERE table_name = 'engine_settings' AND column_name = 'mode'"
            )
        ).scalar_one()
    assert default.startswith("'REAL_DELAYED'")
    assert settings.mode.value in {"SIMULATED", "REAL_DELAYED"}
    assert settings.tick_interval_ms == 1000
    assert settings.is_session_schedule_enforced is True
    assert len(parameters) == CATALOGUE_SIZE
    assert parameters["KO"].model == "MERTON"
    assert parameters["GC"].model == "MEAN_REVERTING"
    assert parameters["UST-2035"].model == "YIELD_CURVE"
    assert set(curves) == {"USD", "EUR", "TND"}
    assert "Trésor" in curves["USD"].source
    assert "SYNTHÉTIQUE" in curves["TND"].source


def test_every_instrument_moves_and_bonds_stay_close_to_their_reference(
    database_engine: Engine,
) -> None:
    feed = build_price_feed(
        database_engine,
        SimulationRepository(database_engine).engine_settings(),
        {},
        TUESDAY_SESSION,
        seed=11,
        session_hours_override=None,
    )

    quotes = {quote.symbol: quote for quote in feed.tick(TUESDAY_SESSION)}
    waiting = {quote.symbol for quote in feed.initial_quotes(TUESDAY_SESSION)}

    # Mardi 27/10/2026 14:00 UTC : l'Amérique et l'Europe sont en séance, l'Asie et Tunis non
    assert {"KO", "AAPL", "SAP", "NESN", "EURUSD", "CL", "SPX", "SX5E"} <= set(quotes)
    assert {"7203", "0700", "2330", "005930", "RELIANCE", "TUNINDEX", "TN-2033"} <= waiting
    assert len(quotes) + len(waiting) == CATALOGUE_SIZE
    reference = SimulationRepository(database_engine).reference_prices()
    for symbol in ("UST-2028", "UST-2031", "UST-2035", "UST-2055", "OAT-2036", "BUND-2035"):
        # Prix calculé sur la courbe du jour de référence : à moins de 2 % du prix relevé.
        assert abs(quotes[symbol].price / reference[symbol] - 1) < Decimal("0.02"), symbol
    assert quotes["CL"].price.as_tuple().exponent == -2


@pytest.mark.usefixtures("simulated_mode")
def test_the_worker_publishes_quotes_and_its_status_on_redis(
    service_settings: Settings, redis_client: Redis, tmp_path: Path
) -> None:
    heartbeat_file = tmp_path / "market-feed.heartbeat"
    settings = service_settings.model_copy(
        update={"market_session_hours": "ignored", "heartbeat_file": heartbeat_file}
    )
    started = time.time()

    def has_ticked_twice() -> bool:
        message = redis_client.get(latest_quote_key("KO"))
        return message is not None and json.loads(str(message))["sequence"] >= 2

    async def run_until_two_ticks() -> None:
        # Base neuve : le fil crée d'abord 5 ans d'historique ; on attend la condition elle-même
        stop = asyncio.Event()
        task = asyncio.create_task(run_price_feed(settings, stop))
        deadline = time.monotonic() + FEED_START_TIMEOUT_SECONDS
        while not has_ticked_twice() and time.monotonic() < deadline:
            await asyncio.sleep(0.2)
        stop.set()
        await task

    asyncio.run(run_until_two_ticks())

    latest = json.loads(str(redis_client.get(latest_quote_key("KO"))))
    status = json.loads(str(redis_client.get(STATUS_KEY)))
    assert latest["symbol"] == "KO"
    assert latest["sequence"] >= 2
    assert latest["source"] == "SIMULATED"
    assert status["isSessionScheduleEnforced"] is False
    assert len(redis_client.keys("quote:latest:*")) == CATALOGUE_SIZE
    # Le battement de cœur publié a aussi touché le fichier lu par la vérification de santé
    assert heartbeat_file.stat().st_mtime >= started - 1


@pytest.mark.usefixtures("simulated_mode")
def test_the_status_route_reports_a_stopped_feed_then_a_running_one(
    api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
) -> None:
    stopped = api.get("/api/v1/market/status", headers=authorization()).json()

    redis_client.set(
        STATUS_KEY,
        json.dumps(
            {
                "schemaVersion": 1,
                "mode": "SIMULATED",
                "source": "SIMULATED",
                "isSessionScheduleEnforced": True,
                "tickIntervalMs": 1000,
                "settingsVersion": 1,
                "heartbeatAt": "2026-10-27T13:59:58Z",
            }
        ),
    )
    running = api.get("/api/v1/market/status", headers=authorization()).json()

    assert stopped["isFeedRunning"] is False
    assert stopped["heartbeatAt"] is None
    assert stopped["mode"] == "SIMULATED"
    assert running == {
        "mode": "SIMULATED",
        "source": "SIMULATED",
        "isFeedRunning": True,
        "isSessionScheduleEnforced": True,
        "tickIntervalMs": 1000,
        "heartbeatAt": "2026-10-27T13:59:58Z",
        "replay": None,
        "realDelayed": None,
    }


def test_a_silent_feed_is_declared_stopped(
    api: TestClient, authorization: AuthorizationHeader, redis_client: Redis
) -> None:
    redis_client.set(
        STATUS_KEY,
        json.dumps(
            {
                "schemaVersion": 1,
                "mode": "SIMULATED",
                "source": "SIMULATED",
                "isSessionScheduleEnforced": True,
                "tickIntervalMs": 1000,
                "settingsVersion": 1,
                "heartbeatAt": "2026-10-27T13:58:00Z",
            }
        ),
    )

    status = api.get("/api/v1/market/status", headers=authorization()).json()

    assert status["isFeedRunning"] is False  # 2 minutes sans signe de vie
