"""Les modèles de tarification (ACT-01, ADR-038 D4).

Révision : 0007
Précédente : 0006
Créée le : 2026-11-06

`pricing_models` : chaque entraînement, figé tel que montré. Le modèle lui-même n'est pas gardé : le
fichier des contrats, l'algorithme, les variables et la graine suffisent à le refaire à l'identique.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE pricing_models (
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
    op.execute("CREATE INDEX pricing_models_of_owner ON pricing_models (owner_id, created_at DESC)")


def downgrade() -> None:
    op.execute("DROP TABLE pricing_models")
