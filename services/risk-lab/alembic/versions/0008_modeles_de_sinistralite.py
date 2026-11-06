"""Les modèles de sinistralité (ACT-03, ADR-038 D6).

Révision : 0008
Précédente : 0007
Créée le : 2026-11-06

`claim_models` : même forme que `pricing_models`. Le modèle se refait à la demande (ADR-038 D4).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE claim_models (
            id            uuid PRIMARY KEY,
            owner_id      uuid NOT NULL,
            name          text NOT NULL CHECK (length(name) BETWEEN 3 AND 80),
            algorithm     text NOT NULL,
            content       jsonb NOT NULL,
            mlflow_run_id text NOT NULL,
            created_at    timestamptz NOT NULL
        )
        """
    )
    op.execute("CREATE INDEX claim_models_of_owner ON claim_models (owner_id, created_at DESC)")


def downgrade() -> None:
    op.execute("DROP TABLE claim_models")
