"""Les liens des titres analysés en HTTPS, comme ceux de market-engine (révision 0040).

Révision : 0009
Précédente : 0008
Créée le : 2026-11-06
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE article_sentiments
        SET link = 'https://' || substr(link, length('http://') + 1)
        WHERE link LIKE 'http://%'
        """
    )


def downgrade() -> None:
    """Rien à défaire : le lien en HTTPS mène à la même page."""
