"""Les versions anciennes du score des actifs sont archivées (EXT-242).

Révision : 0013
Précédente : 0012
Créée le : 2026-11-26

136 versions s'étaient accumulées (14 pages), une à chaque série de parcours, presque toutes
identiques. L'active et les 3 versions les plus récentes restent listées ; les autres sont
archivées : jamais supprimées, elles sortent seulement de la liste. Une nouvelle version archive à
son tour la plus ancienne en trop.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0013"
down_revision: str | None = "0012"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

KEPT_OLDER_VERSIONS = 3


def upgrade() -> None:
    op.execute("ALTER TABLE asset_score_models ADD COLUMN archived_at timestamptz")
    op.execute(
        f"""
        UPDATE asset_score_models SET archived_at = now()
        WHERE NOT is_active
          AND id NOT IN (
              SELECT id FROM asset_score_models WHERE NOT is_active
              ORDER BY version DESC LIMIT {KEPT_OLDER_VERSIONS}
          )
        """  # noqa: S608 : texte constant de ce fichier
    )


def downgrade() -> None:
    op.execute("ALTER TABLE asset_score_models DROP COLUMN archived_at")
