"""Initialisation : documente le schéma « market » et crée la table de version Alembic.

Révision : 0001
Précédente :
Créée le : 2026-10-26
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("COMMENT ON SCHEMA market IS 'Floorlight — données du service market-engine'")


def downgrade() -> None:
    op.execute("COMMENT ON SCHEMA market IS NULL")
