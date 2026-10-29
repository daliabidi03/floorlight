"""Licence de la Banque centrale de Tunisie corrigée (feuille de route, étape 3).

Révision : 0020
Précédente : 0019
Créée le : 2026-10-29

La migration 0015 disait la BCT sans « aucune clause de réutilisation publiée ». Ses « Termes et
conditions d'utilisation » (termes.pdf, lus le 29/10/2026) réservent pourtant les données du site à
un usage exclusivement personnel, sans recopie sur un autre site ni distribution (ADR-010 D2,
correction du 29/10/2026). L'écran cite désormais cette clause.

Une licence déjà corrigée par un administrateur (ADM-02) est gardée : seul le texte d'origine est
remplacé. La version augmente : un administrateur qui éditait la source l'apprend (409).
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0020"
down_revision: str | None = "0019"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

ORIGINAL_LICENCE = (
    "Donnée publique officielle, publiée chaque jour ouvré ; aucune clause de réutilisation "
    "publiée (vérifié le 28/10/2026) : source citée, cours jamais redistribués hors de Floorlight"
)
CORRECTED_LICENCE = (
    "Conditions d'utilisation de la BCT (termes.pdf, lues le 29/10/2026) : téléchargement à des "
    "fins exclusivement personnelles, ni recopie sur un autre site ni distribution ; usage "
    "pédagogique local, source citée, cours jamais redistribués hors de Floorlight"
)


def _replace_licence(current: str, replacement: str) -> None:
    op.get_bind().exec_driver_sql(
        "UPDATE data_sources SET licence = %s, version = version + 1, updated_at = now() "
        "WHERE code = 'BCT_RATES' AND licence = %s",
        (replacement, current),
    )


def upgrade() -> None:
    _replace_licence(ORIGINAL_LICENCE, CORRECTED_LICENCE)


def downgrade() -> None:
    _replace_licence(CORRECTED_LICENCE, ORIGINAL_LICENCE)
