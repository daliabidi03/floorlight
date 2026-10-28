"""Instruments et sources de données gérés par l'administrateur (ADM-02, ADR-007 D20).

Révision : 0013
Précédente : 0012
Créée le : 2026-10-28

Chaque instrument et chaque source de données ont désormais une version (contrôle des conflits)
et l'auteur de leur dernière modification. Archiver un instrument (`is_active = false`) le
retire du catalogue et du fil des prix, sans rien supprimer.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        ALTER TABLE instruments
            ADD COLUMN version    integer NOT NULL DEFAULT 1,
            ADD COLUMN updated_by uuid
        """
    )
    op.execute(
        """
        ALTER TABLE data_sources
            ADD COLUMN version    integer NOT NULL DEFAULT 1,
            ADD COLUMN updated_by uuid,
            ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now()
        """
    )


def downgrade() -> None:
    op.execute(
        "ALTER TABLE data_sources DROP COLUMN updated_at, DROP COLUMN updated_by, "
        "DROP COLUMN version"
    )
    op.execute("ALTER TABLE instruments DROP COLUMN updated_by, DROP COLUMN version")
