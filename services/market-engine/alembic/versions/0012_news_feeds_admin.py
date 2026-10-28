"""Flux d'actualités gérés par l'administrateur (ADM-02, ADR-007 D19).

Révision : 0012
Précédente : 0011
Créée le : 2026-10-28

Chaque flux a désormais une version (contrôle des conflits), un auteur et une date de dernière
modification. Archiver un flux (`is_active = false`) arrête sa lecture et retire ses titres du
fil, sans les supprimer : ils reviennent s'il est réactivé.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0012"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE news_feeds
            ADD COLUMN version    integer NOT NULL DEFAULT 1,
            ADD COLUMN updated_by uuid,
            ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now()
        """
    )


def downgrade() -> None:
    op.execute(
        "ALTER TABLE news_feeds DROP COLUMN updated_at, DROP COLUMN updated_by, DROP COLUMN version"
    )
