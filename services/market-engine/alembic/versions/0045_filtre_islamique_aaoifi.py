"""Le troisième seuil de la norme 21 de l'AAOIFI : revenus non conformes (EXT-17).

Révision : 0045
Précédente : 0044
Créée le : 2026-11-07
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0045"
down_revision: str | None = "0044"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE islamic_screening_settings
        ADD COLUMN max_non_compliant_revenue_share numeric(5, 4) NOT NULL DEFAULT 0.05
        """
    )


def downgrade() -> None:
    op.execute("ALTER TABLE islamic_screening_settings DROP COLUMN max_non_compliant_revenue_share")
