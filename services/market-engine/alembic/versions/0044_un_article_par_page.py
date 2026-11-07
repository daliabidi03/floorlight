"""Un article par page, en HTTP comme en HTTPS (EXT-18, décision de l'utilisateur du 07/11/2026).

Révision : 0044
Précédente : 0043
Créée le : 2026-11-07

Le flux de la Banque du Japon a publié les mêmes articles sous leurs deux liens : la révision 0040
les a laissés, rien ne devant être supprimé sans accord. L'article gardé est celui en HTTPS, il
reçoit les actifs et les zones de son jumeau. L'index rend ce doublon impossible.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0044"
down_revision: str | None = "0043"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE news_articles AS kept
        SET symbols = ARRAY(SELECT DISTINCT unnest(kept.symbols || twin.symbols) ORDER BY 1),
            zones = ARRAY(SELECT DISTINCT unnest(kept.zones || twin.zones) ORDER BY 1)
        FROM news_articles AS twin
        WHERE kept.link LIKE 'https://%'
          AND twin.link = 'http://' || substr(kept.link, length('https://') + 1)
        """
    )
    op.execute(
        """
        DELETE FROM news_articles AS twin
        USING news_articles AS kept
        WHERE twin.link LIKE 'http://%'
          AND kept.link = 'https://' || substr(twin.link, length('http://') + 1)
        """
    )
    op.execute(
        """
        CREATE UNIQUE INDEX news_articles_one_per_page
        ON news_articles (regexp_replace(link, '^https?://', ''))
        """
    )


def downgrade() -> None:
    """Les doublons retirés ne reviennent pas : ils sont dans la sauvegarde d'avant la migration."""
    op.execute("DROP INDEX news_articles_one_per_page")
