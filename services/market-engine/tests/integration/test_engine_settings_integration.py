"""Réglages du moteur (ADM-06), sur une vraie base : versionnés, audités ; un rejeu sans avenir."""

import json
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.domain.candles import CandleSeries
from app.services.audit_delivery import deliver_pending
from app.services.audit_outbox import AuditOutbox
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history
from app.services.replay_feed_builder import build_replay_feed
from app.services.simulation_repository import SimulationRepository
from floorlight_auth.testing import SAMPLE_USER_ID, TokenFactory

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/engine-settings"
ADMIN_PERMISSION = "simulation_settings:manage"


@pytest.fixture
def admin(token_factory: TokenFactory) -> dict[str, str]:
    token = token_factory.issue(
        roles=["ADMIN"], permissions=[ADMIN_PERMISSION, "market:read"], accountType="COLLABORATOR"
    )
    return {"Authorization": f"Bearer {token}", "X-Correlation-Id": "reglages-test-1"}


@pytest.fixture(autouse=True)
def simulated_mode_afterwards(database_engine: Engine) -> Iterator[None]:
    """Chaque test laisse le moteur en mode Simulé, sans action d'audit en attente."""
    ensure_history(database_engine, date(2026, 10, 27))
    yield
    with database_engine.begin() as connection:
        connection.execute(
            text(
                """
                UPDATE engine_settings
                SET mode = 'SIMULATED', replay_speed = 60, replay_start_date = NULL
                """
            )
        )
        connection.execute(text("DELETE FROM audit_outbox"))
        connection.execute(text("DELETE FROM candles WHERE series = 'REPLAY'"))


def outbox_rows(engine: Engine) -> list[dict[str, object]]:
    with engine.connect() as connection:
        rows = connection.execute(
            text("SELECT * FROM audit_outbox ORDER BY occurred_at")
        ).mappings()
        return [dict(row) for row in rows]


def first_replay_day(api: TestClient, admin: dict[str, str]) -> tuple[date, int]:
    settings = api.get(ROUTE, headers=admin).json()
    return date.fromisoformat(settings["replayAvailableFrom"]), settings["version"]


def test_an_administrator_reads_the_mode_and_the_replay_dates(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    body = api.get(ROUTE, headers=admin).json()

    ranges = CandleRepository(database_engine).history_ranges().values()
    # Jamais réglée par un administrateur, l'installation est en Réel différé (ADR-010)
    assert body["mode"] == "REAL_DELAYED"
    assert body["availableModes"] == ["SIMULATED", "HISTORICAL_REPLAY", "REAL_DELAYED"]
    # Ce que « Réinitialiser » rétablit, et les bornes de la vitesse (ADR-022 D11)
    assert (body["defaultMode"], body["defaultReplaySpeed"]) == ("REAL_DELAYED", 60)
    assert (body["minReplaySpeed"], body["maxReplaySpeed"]) == (1, 1000)
    # Le lendemain du premier jour commun : chaque instrument y a une clôture de veille
    first_common = max(item.first_day for item in ranges)
    assert body["replayAvailableFrom"] == (first_common + timedelta(days=1)).isoformat()
    assert body["replayAvailableTo"] == min(item.last_day for item in ranges).isoformat()


def test_switching_to_replay_is_versioned_and_audited_in_the_same_transaction(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    start, version = first_replay_day(api, admin)

    response = api.put(
        ROUTE,
        json={
            "mode": "HISTORICAL_REPLAY",
            "replaySpeed": 1000,
            "replayStartDate": start.isoformat(),
            "version": version,
        },
        headers=admin,
    )

    assert response.status_code == 200
    assert response.json()["version"] == version + 1
    assert response.json()["mode"] == "HISTORICAL_REPLAY"
    [event] = outbox_rows(database_engine)
    assert event["action"] == "SIMULATION_SETTINGS_CHANGED"
    assert event["actor_id"] == SAMPLE_USER_ID
    assert event["actor_roles"] == ["ADMIN"]
    assert event["target_type"] == "ENGINE_SETTINGS"
    assert event["correlation_id"] == "reglages-test-1"
    assert event["details"] == {
        "mode": "SIMULATED → HISTORICAL_REPLAY",
        "replaySpeed": "60 → 1000",
        "replayStartDate": f"— → {start.isoformat()}",
    }
    assert event["delivered_at"] is None


def test_switching_to_real_delayed_is_audited(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    version = api.get(ROUTE, headers=admin).json()["version"]

    response = api.put(
        ROUTE, json={"mode": "REAL_DELAYED", "replaySpeed": 60, "version": version}, headers=admin
    )

    assert response.status_code == 200
    assert response.json()["mode"] == "REAL_DELAYED"
    [event] = outbox_rows(database_engine)
    assert event["details"] == {"mode": "SIMULATED → REAL_DELAYED"}


def test_the_same_values_change_nothing(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    current = api.get(ROUTE, headers=admin).json()

    response = api.put(
        ROUTE,
        json={
            "mode": "SIMULATED",
            "replaySpeed": 60,
            "replayStartDate": None,
            "version": current["version"],
        },
        headers=admin,
    )

    assert response.json()["version"] == current["version"]
    assert outbox_rows(database_engine) == []


def test_a_change_made_on_stale_settings_is_refused(api: TestClient, admin: dict[str, str]) -> None:
    start, version = first_replay_day(api, admin)
    change = {"mode": "HISTORICAL_REPLAY", "replaySpeed": 10, "replayStartDate": start.isoformat()}
    api.put(ROUTE, json={**change, "version": version}, headers=admin)

    stale = api.put(ROUTE, json={**change, "replaySpeed": 20, "version": version}, headers=admin)

    assert stale.status_code == 409
    assert stale.json()["code"] == "SETTINGS_CHANGED"


@pytest.mark.parametrize(
    ("change", "status", "code"),
    [
        ({"mode": "HISTORICAL_REPLAY", "replaySpeed": 60}, 422, "REPLAY_START_DATE_REQUIRED"),
        (
            {"mode": "HISTORICAL_REPLAY", "replaySpeed": 60, "replayStartDate": "1990-01-02"},
            422,
            "REPLAY_START_DATE_OUT_OF_HISTORY",
        ),
        ({"mode": "SIMULATED", "replaySpeed": 0}, 400, "VALIDATION_FAILED"),
        ({"mode": "SIMULATED", "replaySpeed": 1001}, 400, "VALIDATION_FAILED"),
    ],
)
def test_invalid_changes_are_explained(
    api: TestClient,
    admin: dict[str, str],
    database_engine: Engine,
    change: dict[str, object],
    status: int,
    code: str,
) -> None:
    version = api.get(ROUTE, headers=admin).json()["version"]

    response = api.put(ROUTE, json={**change, "version": version}, headers=admin)

    assert response.status_code == status
    assert response.json()["code"] == code
    assert outbox_rows(database_engine) == []


def test_only_the_simulation_settings_permission_may_read_or_change(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    trader = authorization()

    assert api.get(ROUTE, headers=trader).status_code == 403
    assert (
        api.put(
            ROUTE, json={"mode": "SIMULATED", "replaySpeed": 60, "version": 1}, headers=trader
        ).status_code
        == 403
    )


def test_the_outbox_is_delivered_once_with_the_service_token(
    api: TestClient, admin: dict[str, str], database_engine: Engine
) -> None:
    start, version = first_replay_day(api, admin)
    api.put(
        ROUTE,
        json={
            "mode": "HISTORICAL_REPLAY",
            "replaySpeed": 60,
            "replayStartDate": start.isoformat(),
            "version": version,
        },
        headers=admin,
    )
    received: list[httpx2.Request] = []
    statuses = [503, 202]

    def core_api(request: httpx2.Request) -> httpx2.Response:
        received.append(request)
        return httpx2.Response(statuses.pop(0))

    client = httpx2.Client(
        transport=httpx2.MockTransport(core_api), base_url="http://core-api:8081"
    )
    outbox = AuditOutbox(database_engine)

    assert deliver_pending(outbox, client, "jeton-de-service") == 0  # core-api répond 503
    assert outbox_rows(database_engine)[0]["attempts"] == 1
    assert deliver_pending(outbox, client, "jeton-de-service") == 1
    assert deliver_pending(outbox, client, "jeton-de-service") == 0  # plus rien en attente

    request = received[-1]
    assert request.url.path == "/internal/v1/audit-events"
    assert request.headers["X-Internal-Token"] == "jeton-de-service"
    assert request.headers["X-Correlation-Id"] == "reglages-test-1"
    body = json.loads(request.content)
    assert body["action"] == "SIMULATION_SETTINGS_CHANGED"
    assert body["service"] == "market-engine"
    assert body["actorId"] == str(SAMPLE_USER_ID)
    assert outbox_rows(database_engine)[0]["delivered_at"] is not None


def test_a_replay_shows_the_past_up_to_its_clock_never_the_future(
    api: TestClient,
    admin: dict[str, str],
    authorization: AuthorizationHeader,
    database_engine: Engine,
) -> None:
    start, version = first_replay_day(api, admin)
    start = start + timedelta(days=30)
    api.put(
        ROUTE,
        json={
            "mode": "HISTORICAL_REPLAY",
            "replaySpeed": 1000,
            "replayStartDate": start.isoformat(),
            "version": version,
        },
        headers=admin,
    )
    settings = SimulationRepository(database_engine).engine_settings()
    real_now = datetime(2026, 10, 28, 10, tzinfo=UTC)
    feed = build_replay_feed(
        database_engine, settings, real_now, None, session_hours_override=False
    )
    feed.initial_quotes(real_now)
    for second in range(1, 200):  # 200 s réelles à x1000 : un peu plus de deux jours rejoués
        feed.tick(real_now + timedelta(seconds=second))
    CandleRepository(database_engine).save_aggregated(
        feed.pending_candles(), CandleSeries.REPLAY, feed.candle_source
    )

    body = api.get(
        "/api/v1/market/instruments/KO/candles",
        params={"timeframe": "D1", "limit": 20},
        headers=authorization(),
    ).json()

    days = [(candle["time"][:10], candle["source"]) for candle in body["candles"]]
    replayed = [day for day, source in days if source == "HISTORICAL_REPLAY"]
    history = [day for day, source in days if source != "HISTORICAL_REPLAY"]
    assert replayed[0] == start.isoformat()
    assert max(history) < start.isoformat()  # aucune journée réelle après le départ du rejeu
    assert replayed == sorted(replayed)
    assert "HISTORICAL_REPLAY" in {source["code"] for source in body["sources"]}
