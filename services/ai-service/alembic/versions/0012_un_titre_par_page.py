"""Un titre analysé par page (EXT-18, décision de l'utilisateur du 07/11/2026).

Révision : 0012
Précédente : 0011
Créée le : 2026-11-07

Un article repris sous un nouvel identifiant comptait deux fois dans le sentiment du jour. Le plus
récent reste ; son jumeau lui lègue son explication s'il n'en a pas. L'index rend ce doublon
impossible, et l'enregistrement d'une analyse ignore un titre déjà connu.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0012"
down_revision: str | None = "0011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


LATEST_OF_EACH_PAGE = (
    "SELECT link, max(article_id) AS article_id FROM article_sentiments GROUP BY link"
)


def upgrade() -> None:
    op.execute(
        f"""
        UPDATE article_explanations AS explanation
        SET article_id = kept.article_id
        FROM article_sentiments AS title
        JOIN ({LATEST_OF_EACH_PAGE}) AS kept ON kept.link = title.link
        WHERE explanation.article_id = title.article_id
          AND title.article_id <> kept.article_id
          AND NOT EXISTS (
              SELECT 1 FROM article_explanations AS known WHERE known.article_id = kept.article_id
          )
        """  # noqa: S608 : texte constant de ce fichier
    )
    op.execute(
        f"""
        DELETE FROM article_sentiments AS title
        USING ({LATEST_OF_EACH_PAGE}) AS kept
        WHERE title.link = kept.link AND title.article_id <> kept.article_id
        """  # noqa: S608 : texte constant de ce fichier
    )
    op.execute("CREATE UNIQUE INDEX article_sentiments_one_per_page ON article_sentiments (link)")


def downgrade() -> None:
    """Les doublons retirés ne reviennent pas : ils sont dans la sauvegarde d'avant la migration."""
    op.execute("DROP INDEX article_sentiments_one_per_page")
