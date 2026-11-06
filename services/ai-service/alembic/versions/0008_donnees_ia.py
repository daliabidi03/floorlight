"""Les données des modèles d'IA (ADM-04, ADR-028 D14).

Révision : 0008
Précédente : 0007
Créée le : 2026-11-06

`dataset_settings` : ce que l'administrateur a décidé pour un jeu, avec sa raison. Sans ligne, le
jeu est utilisé. `updated_by` vient de core : aucune clé étrangère entre schémas.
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
        CREATE TABLE dataset_settings (
            code       text PRIMARY KEY,
            is_used    boolean NOT NULL,
            reason     text NOT NULL,
            updated_by uuid NOT NULL,
            updated_at timestamptz NOT NULL
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE dataset_settings")
