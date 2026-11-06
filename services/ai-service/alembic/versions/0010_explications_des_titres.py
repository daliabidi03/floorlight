"""Pourquoi un titre a ce score (XAI-00, ADR-028 D15).

Révision : 0010
Précédente : 0009
Créée le : 2026-11-06

`article_explanations` : l'explication d'un titre, calculée à la première demande, puis relue. Elle
ne garde que les mots du titre et leur poids, jamais le texte de l'article.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE article_explanations (
            id         uuid PRIMARY KEY,
            article_id bigint NOT NULL UNIQUE REFERENCES article_sentiments (article_id)
                ON DELETE CASCADE,
            content    jsonb NOT NULL,
            created_at timestamptz NOT NULL
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE article_explanations")
