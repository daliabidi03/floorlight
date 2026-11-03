"""Boîte d'envoi du journal d'audit : inscrite avec le changement, livrée au nom du service."""

import json
from datetime import UTC, datetime
from uuid import UUID

import httpx2
import pytest
from sqlalchemy import Engine, text

from floorlight_audit import AuditOutbox, Author, deliver_pending, record_action
from floorlight_auth import AccountType, AuthenticatedUser

ADMIN = AuthenticatedUser(
    user_id=UUID("11111111-2222-3333-4444-555555555555"),
    roles=frozenset({"ADMIN"}),
    permissions=frozenset({"ai_model:manage"}),
    account_type=AccountType.COLLABORATOR,
)
NOW = datetime(2026, 11, 3, 15, tzinfo=UTC)
TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests


def record(database: Engine, correlation_id: str | None = "requete-1") -> None:
    with database.begin() as connection:
        record_action(
            connection,
            Author(ADMIN, correlation_id, NOW),
            "AI_MODEL_ACTIVATED",
            ("TREND_MODEL", "KO-3"),
            {"symbol": "KO", "version": "3"},
        )


def test_an_action_is_delivered_once_in_the_name_of_its_service(empty_outbox: Engine) -> None:
    record(empty_outbox)
    received: list[httpx2.Request] = []

    def core_api(request: httpx2.Request) -> httpx2.Response:
        received.append(request)
        return httpx2.Response(201)

    client = httpx2.Client(base_url="http://core-api", transport=httpx2.MockTransport(core_api))
    outbox = AuditOutbox(empty_outbox)

    assert deliver_pending(outbox, client, TOKEN, "ai-service") == 1
    assert deliver_pending(outbox, client, TOKEN, "ai-service") == 0
    assert len(received) == 1
    body = json.loads(received[0].content)
    assert body["service"] == "ai-service"
    assert body["action"] == "AI_MODEL_ACTIVATED"
    assert body["actorRoles"] == ["ADMIN"]
    assert body["details"] == {"symbol": "KO", "version": "3"}
    assert body["occurredAt"] == "2026-11-03T15:00:00Z"
    assert received[0].headers["X-Internal-Token"] == TOKEN
    assert received[0].headers["X-Correlation-Id"] == "requete-1"


def test_a_refused_action_stays_pending_with_its_error(empty_outbox: Engine) -> None:
    record(empty_outbox, correlation_id=None)
    client = httpx2.Client(
        base_url="http://core-api",
        transport=httpx2.MockTransport(lambda request: httpx2.Response(400)),
    )
    outbox = AuditOutbox(empty_outbox)

    assert deliver_pending(outbox, client, TOKEN, "ai-service") == 0
    assert len(outbox.pending(10)) == 1
    with empty_outbox.connect() as connection:
        attempts, error = connection.execute(
            text("SELECT attempts, last_error FROM audit_outbox")
        ).one()
    assert (attempts, error) == (1, "HTTP 400")


def test_an_action_exists_only_if_its_change_exists(empty_outbox: Engine) -> None:
    with (
        pytest.raises(RuntimeError, match="le changement échoue"),
        empty_outbox.begin() as connection,
    ):
        record_action(connection, Author(ADMIN, None, NOW), "AI_MODEL_ACTIVATED", ("T", "1"), {})
        raise RuntimeError("le changement échoue")
    assert AuditOutbox(empty_outbox).pending(10) == []
