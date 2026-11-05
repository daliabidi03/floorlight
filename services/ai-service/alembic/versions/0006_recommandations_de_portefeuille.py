"""Recommandations de portefeuille (IA-PRD-02, ADR-028 D12).

Révision : 0006
Précédente : 0005
Créée le : 2026-11-05

`portfolio_recommendations` : chaque proposition, figée telle que montrée (`content`).
`portfolio_id` et `owner_id` viennent de core : aucune clé étrangère entre schémas.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE portfolio_recommendations (
            id           uuid PRIMARY KEY,
            portfolio_id uuid NOT NULL,
            owner_id     uuid NOT NULL,
            content      jsonb NOT NULL,
            created_at   timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX portfolio_recommendations_latest "
        "ON portfolio_recommendations (portfolio_id, owner_id, created_at DESC)"
    )


def downgrade() -> None:
    op.execute("DROP TABLE portfolio_recommendations")
