"""Les calculs longs et les résultats du stress testing (ST-00, ADR-037).

Révision : 0002
Précédente : 0001
Créée le : 2026-11-06

`jobs` : la file du worker `risk-jobs` (ADR-002 D8). `stress_test_runs` : chaque stress test, figé
tel que montré (`content`) ; `owner_id` vient de core : aucune clé étrangère entre schémas.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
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
        CREATE TABLE stress_test_runs (
            id         uuid PRIMARY KEY,
            owner_id   uuid NOT NULL,
            scenario   text NOT NULL,
            content    jsonb NOT NULL,
            created_at timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX stress_test_runs_of_owner ON stress_test_runs (owner_id, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE stress_test_runs")
    op.execute("DROP TABLE jobs")
