"""Les liens d'actualités en HTTPS (règle d'or 6, relevé du 06/11/2026).

Révision : 0040
Précédente : 0039
Créée le : 2026-11-06

Le flux de la Banque du Japon publie ses liens en HTTP, alors que son site répond en HTTPS : les
articles déjà gardés passent en HTTPS, les suivants arrivent ainsi (`secure_link`). Le flux alterne
les deux depuis le 05/11/2026 : un article déjà présent sous ses deux liens n'est pas touché,
rien n'est supprimé ici, et la lecture sert de toute façon le lien en HTTPS.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0040"
down_revision: str | None = "0039"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE news_articles AS article
        SET link = 'https://' || substr(article.link, length('http://') + 1)
        WHERE article.link LIKE 'http://%'
          AND NOT EXISTS (
              SELECT 1 FROM news_articles AS twin
              WHERE twin.link = 'https://' || substr(article.link, length('http://') + 1)
          )
        """
    )


def downgrade() -> None:
    """Rien à défaire : le lien en HTTPS mène à la même page."""
