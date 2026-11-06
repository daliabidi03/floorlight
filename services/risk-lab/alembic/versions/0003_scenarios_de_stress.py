"""Les scénarios enregistrés (ST-SCN-01, ST-SCN-02, ADR-037 D6).

Révision : 0003
Précédente : 0002
Créée le : 2026-11-06

`stress_scenarios` : ce qu'un analyste compose ou génère. Les modèles prédéfinis et les crises
historiques vivent dans le code : ils ne se modifient pas, on en repart. `owner_id` vient de core.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE stress_scenarios (
            id          uuid PRIMARY KEY,
            owner_id    uuid NOT NULL,
            name        text NOT NULL CHECK (length(name) BETWEEN 3 AND 80),
            description text NOT NULL,
            kind        text NOT NULL CHECK (kind IN ('CUSTOM', 'MONTE_CARLO', 'REVERSE')),
            horizon     smallint NOT NULL CHECK (horizon BETWEEN 1 AND 3),
            shocks      jsonb NOT NULL,
            created_at  timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX stress_scenarios_of_owner ON stress_scenarios (owner_id, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE stress_scenarios")
