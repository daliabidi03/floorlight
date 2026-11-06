"""L'administration du stress testing (ADM-05, ST-MDL-04, ADR-037 D10).

Révision : 0005
Précédente : 0004
Créée le : 2026-11-06

- `stress_scenarios` accepte le type `SHARED` : un scénario publié par l'administrateur, visible de
  tous les analystes.
- `stress_scenario_states` : archivé ou non, pour un modèle prédéfini comme pour un scénario
  partagé. Rien n'est supprimé : réactiver change l'état.
- `stress_thresholds` : les seuils réglés par l'administrateur. Une ligne absente garde le seuil
  par défaut du code.
- `audit_outbox` : la table de `floorlight-audit`, comme dans les autres services Python.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE stress_scenarios DROP CONSTRAINT stress_scenarios_kind_check")
    op.execute(
        """
        ALTER TABLE stress_scenarios ADD CONSTRAINT stress_scenarios_kind_check
        CHECK (kind IN ('CUSTOM', 'MONTE_CARLO', 'REVERSE', 'SHARED'))
        """
    )
    op.execute(
        """
        CREATE TABLE stress_scenario_states (
            code        text PRIMARY KEY,
            is_archived boolean NOT NULL,
            changed_by  uuid NOT NULL,
            changed_at  timestamptz NOT NULL
        )
        """
    )
    op.execute(
        """
        CREATE TABLE stress_thresholds (
            code       text PRIMARY KEY,
            orange     double precision NOT NULL,
            red        double precision NOT NULL,
            updated_by uuid NOT NULL,
            updated_at timestamptz NOT NULL
        )
        """
    )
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
    op.execute("DROP TABLE stress_thresholds")
    op.execute("DROP TABLE stress_scenario_states")
    op.execute("ALTER TABLE stress_scenarios DROP CONSTRAINT stress_scenarios_kind_check")
    op.execute(
        """
        ALTER TABLE stress_scenarios ADD CONSTRAINT stress_scenarios_kind_check
        CHECK (kind IN ('CUSTOM', 'MONTE_CARLO', 'REVERSE'))
        """
    )
