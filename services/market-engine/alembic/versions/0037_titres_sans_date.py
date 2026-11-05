"""Titres d'actualité sans la date que la source y écrit.

Révision : 0037
Précédente : 0036
Créée le : 2026-11-05

La Banque nationale suisse date ses titres (« 2026-11-05 - Martin Schlegel: … »). Le collecteur les
nettoie désormais ; cette migration fait de même pour les titres déjà relevés. La date reste celle
de l'article, `published_at` : rien ne se perd.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0037"
down_revision: str | None = "0036"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        r"""
        UPDATE news_articles
        SET title = regexp_replace(title, '(^|- )\d{4}-\d{2}-\d{2} - ', '\1')
        WHERE title ~ '(^|- )\d{4}-\d{2}-\d{2} - '
        """
    )


def downgrade() -> None:
    """La date retirée d'un titre reste dans `published_at` : rien à rétablir."""
