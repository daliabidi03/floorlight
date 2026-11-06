"""La comparaison des modèles du stress testing (ST-MDL-07, ADR-037 D7).

Révision : 0004
Précédente : 0003
Créée le : 2026-11-06

`stress_model_comparisons` : chaque comparaison, figée telle que montrée, avec son exécution MLflow.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE stress_model_comparisons (
            id            uuid PRIMARY KEY,
            content       jsonb NOT NULL,
            mlflow_run_id text NOT NULL,
            started_by    uuid NOT NULL,
            created_at    timestamptz NOT NULL
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE stress_model_comparisons")
