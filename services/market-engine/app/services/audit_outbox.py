"""Boîte d'envoi du journal d'audit (table `audit_outbox`, ADR-007 D12)."""

import json
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Connection, Engine, text

from floorlight_auth import AuthenticatedUser

# Nom du service, inscrit dans chaque ligne du journal (core-api sait d'où vient l'action).
AUDIT_SOURCE_SERVICE = "market-engine"


@dataclass(frozen=True, slots=True)
class AuditEvent:
    """Action d'administration pour le journal chaîné de core-api (sans donnée personnelle)."""

    id: UUID
    occurred_at: datetime
    actor_id: UUID
    actor_roles: Sequence[str]
    action: str
    target_type: str
    target_id: str
    details: Mapping[str, str]
    correlation_id: str | None

    def to_message(self) -> dict[str, object]:
        """Corps de `POST /internal/v1/audit-events` (core-api)."""
        return {
            "eventId": str(self.id),
            "service": AUDIT_SOURCE_SERVICE,
            "occurredAt": self.occurred_at.isoformat().replace("+00:00", "Z"),
            "actorId": str(self.actor_id),
            "actorRoles": sorted(self.actor_roles),
            "action": self.action,
            "targetType": self.target_type,
            "targetId": self.target_id,
            "details": dict(self.details),
        }


@dataclass(frozen=True, slots=True)
class Author:
    """Qui fait l'action d'administration, quand, et dans quelle requête (correlation-id)."""

    user: AuthenticatedUser
    correlation_id: str | None
    now: datetime


def record_action(
    connection: Connection,
    author: Author,
    action: str,
    target: tuple[str, str],
    details: Mapping[str, str],
) -> None:
    """Inscrit l'action dans la boîte d'envoi, dans la transaction du changement."""
    event = new_audit_event(
        author.now,
        author.user.user_id,
        sorted(author.user.roles),
        action,
        target,
        details,
        author.correlation_id,
    )
    add_to_outbox(connection, event)


def new_audit_event(
    occurred_at: datetime,
    actor_id: UUID,
    actor_roles: Sequence[str],
    action: str,
    target: tuple[str, str],
    details: Mapping[str, str],
    correlation_id: str | None,
) -> AuditEvent:
    target_type, target_id = target
    return AuditEvent(
        uuid4(),
        occurred_at,
        actor_id,
        actor_roles,
        action,
        target_type,
        target_id,
        details,
        correlation_id,
    )


def add_to_outbox(connection: Connection, event: AuditEvent) -> None:
    """Ajoute l'action dans la transaction en cours : elle n'existe que si le changement existe."""
    connection.execute(
        text(
            """
            INSERT INTO audit_outbox (id, occurred_at, actor_id, actor_roles, action, target_type,
                                      target_id, details, correlation_id)
            VALUES (:id, :occurred_at, :actor_id, :actor_roles, :action, :target_type,
                    :target_id, CAST(:details AS jsonb), :correlation_id)
            """
        ),
        {
            "id": event.id,
            "occurred_at": event.occurred_at,
            "actor_id": event.actor_id,
            "actor_roles": sorted(event.actor_roles),
            "action": event.action,
            "target_type": event.target_type,
            "target_id": event.target_id,
            "details": json.dumps(dict(event.details), ensure_ascii=False),
            "correlation_id": event.correlation_id,
        },
    )


class AuditOutbox:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def pending(self, limit: int) -> list[AuditEvent]:
        """Actions pas encore livrées, de la plus ancienne à la plus récente."""
        query = text(
            """
            SELECT id, occurred_at, actor_id, actor_roles, action, target_type, target_id,
                   details, correlation_id
            FROM audit_outbox
            WHERE delivered_at IS NULL
            ORDER BY occurred_at
            LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"limit": limit}).mappings().all()
        return [
            AuditEvent(
                id=row["id"],
                occurred_at=row["occurred_at"],
                actor_id=row["actor_id"],
                actor_roles=list(row["actor_roles"]),
                action=row["action"],
                target_type=row["target_type"],
                target_id=row["target_id"],
                details=dict(row["details"]),
                correlation_id=row["correlation_id"],
            )
            for row in rows
        ]

    def mark_delivered(self, event_id: UUID, at: datetime) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text("UPDATE audit_outbox SET delivered_at = :at WHERE id = :id"),
                {"at": at, "id": event_id},
            )

    def record_failure(self, event_id: UUID, error: str) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    UPDATE audit_outbox SET attempts = attempts + 1, last_error = :error
                    WHERE id = :id
                    """
                ),
                {"error": error[:500], "id": event_id},
            )
