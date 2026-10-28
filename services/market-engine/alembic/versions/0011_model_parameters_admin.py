"""Paramètres des modèles réglés par l'administrateur (ADM-06, ADR-007 D18).

Révision : 0011
Précédente : 0010
Créée le : 2026-10-28

- `engine_settings.parameters_version` : augmente à chaque paramètre modifié ; le fil des prix la
  relit chaque seconde et se reconstruit (hors rejeu, qui n'utilise pas ces paramètres et
  reprend sa position grâce à `version`, inchangée) ;
- les courbes des taux ont, comme les instruments, une version (conflits) et leur auteur.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0011"
down_revision: str | None = "0010"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE engine_settings ADD COLUMN parameters_version integer NOT NULL DEFAULT 1"
    )
    op.execute("ALTER TABLE simulation_parameters ADD COLUMN updated_by uuid")
    op.execute(
        """
        ALTER TABLE curve_parameters
            ADD COLUMN version integer NOT NULL DEFAULT 1,
            ADD COLUMN updated_by uuid
        """
    )


def downgrade() -> None:
    op.execute("ALTER TABLE curve_parameters DROP COLUMN updated_by, DROP COLUMN version")
    op.execute("ALTER TABLE simulation_parameters DROP COLUMN updated_by")
    op.execute("ALTER TABLE engine_settings DROP COLUMN parameters_version")
