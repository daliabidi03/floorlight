"""Calculs longs et backtests (Phase 5 : ANA-03, ANA-04, ANA-05, UI-09 ; ADR-002 D8, ADR-021).

Révision : 0029
Précédente : 0028
Créée le : 2026-10-31

- Table `jobs` : la file des calculs longs du service, prise par le worker `market-jobs` avec
  `FOR UPDATE SKIP LOCKED` (paquet `libs/jobs`, même définition dans chaque service).
- Table `backtests` : le résultat d'un backtest, rouvrable dans « Mes analyses ». Une ligne par
  backtest ; ses stratégies (règles, mesures, courbe de valeur, exécutions) en JSON, lues et
  écrites d'un bloc. Seul son propriétaire la lit (vérifié par le service).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0029"
down_revision: str | None = "0028"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE jobs (
            id uuid PRIMARY KEY,
            owner_id uuid NOT NULL,
            kind text NOT NULL,
            status text NOT NULL
                CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
            progress smallint NOT NULL CHECK (progress BETWEEN 0 AND 100),
            message text NOT NULL,
            parameters jsonb NOT NULL,
            result_id uuid,
            error text,
            is_cancel_requested boolean NOT NULL,
            created_at timestamptz NOT NULL,
            started_at timestamptz,
            heartbeat_at timestamptz,
            finished_at timestamptz
        )
        """
    )
    op.execute("CREATE INDEX jobs_waiting ON jobs (created_at) WHERE status = 'QUEUED'")
    op.execute("CREATE INDEX jobs_running ON jobs (heartbeat_at) WHERE status = 'RUNNING'")
    op.execute("CREATE INDEX jobs_by_owner ON jobs (owner_id, created_at DESC)")
    op.execute(
        """
        CREATE TABLE backtests (
            id uuid PRIMARY KEY,
            owner_id uuid NOT NULL,
            job_id uuid NOT NULL UNIQUE REFERENCES jobs (id),
            name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
            symbol text NOT NULL REFERENCES instruments (symbol),
            currency text NOT NULL,
            first_day date NOT NULL,
            last_day date NOT NULL,
            initial_capital numeric(24, 8) NOT NULL CHECK (initial_capital > 0),
            sources text[] NOT NULL,
            is_synthetic boolean NOT NULL,
            execution_model_version text NOT NULL,
            execution_parameters_version integer NOT NULL,
            strategies jsonb NOT NULL,
            created_at timestamptz NOT NULL,
            CHECK (first_day <= last_day)
        )
        """
    )
    op.execute("CREATE INDEX backtests_by_owner ON backtests (owner_id, created_at DESC)")


def downgrade() -> None:
    op.execute("DROP TABLE backtests")
    op.execute("DROP TABLE jobs")
