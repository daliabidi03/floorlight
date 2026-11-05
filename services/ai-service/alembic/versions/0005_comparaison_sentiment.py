"""Comparaison « avec / sans sentiment » d'une version de tendance (IA-SNT-03, ADR-028 D11).

Révision : 0005
Précédente : 0004
Créée le : 2026-11-05

Vide sur les versions d'avant, et tant qu'aucune séance testée n'a de titre.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE trend_models ADD COLUMN sentiment_comparison jsonb")


def downgrade() -> None:
    op.execute("ALTER TABLE trend_models DROP COLUMN sentiment_comparison")
