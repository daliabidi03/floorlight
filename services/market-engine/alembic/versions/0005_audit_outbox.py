"""Boîte d'envoi du journal d'audit (ADR-007 D12).

Révision : 0005
Précédente : 0004
Créée le : 2026-10-28

Une action d'administration du moteur (changement de mode, de vitesse du rejeu…) est écrite ici
dans la même transaction que le changement lui-même. Le worker `market-feed` la livre ensuite au
journal chaîné de core-api (`POST /internal/v1/audit-events`), au moins une fois : aucune action
n'est perdue si core-api est momentanément injoignable.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE audit_outbox (
            id             uuid PRIMARY KEY,
            occurred_at    timestamptz NOT NULL,
            actor_id       uuid NOT NULL,
            actor_roles    text[] NOT NULL,
            action         text NOT NULL CHECK (action ~ '^[A-Z][A-Z_]{2,59}$'),
            target_type    text NOT NULL,
            target_id      text NOT NULL,
            details        jsonb NOT NULL,
            correlation_id text,
            attempts       integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
            last_error     text,
            delivered_at   timestamptz
        )
        """
    )
    op.execute(
        "CREATE INDEX audit_outbox_pending ON audit_outbox (occurred_at) WHERE delivered_at IS NULL"
    )


def downgrade() -> None:
    op.execute("DROP TABLE audit_outbox")
