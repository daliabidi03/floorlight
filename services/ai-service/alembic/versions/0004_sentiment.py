"""Sentiment des actualités : les titres analysés et chaque analyse (IA-SNT-01, ADR-028 D10).

Révision : 0004
Précédente : 0003
Créée le : 2026-11-05

- `article_sentiments` : un titre, sa source, sa date, son lien et ses scores. Jamais le texte de
  l'article (CLAUDE.md §10).
- `sentiment_runs` : une ligne par analyse, avec les mesures de chaque modèle, langue par langue.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE article_sentiments (
            article_id   bigint PRIMARY KEY,
            title        text NOT NULL,
            link         text NOT NULL,
            publisher    text NOT NULL,
            published_at timestamptz NOT NULL,
            language     text NOT NULL,
            symbols      text[] NOT NULL,
            positive     double precision NOT NULL,
            neutral      double precision NOT NULL,
            negative     double precision NOT NULL,
            score        double precision NOT NULL CHECK (score BETWEEN -1 AND 1),
            label        text NOT NULL CHECK (label IN ('positive', 'neutral', 'negative')),
            model        text NOT NULL,
            scored_at    timestamptz NOT NULL
        )
        """
    )
    op.execute(
        "CREATE INDEX article_sentiments_published ON article_sentiments (published_at DESC)"
    )
    op.execute("CREATE INDEX article_sentiments_symbols ON article_sentiments USING gin (symbols)")
    op.execute(
        """
        CREATE TABLE sentiment_runs (
            id            uuid PRIMARY KEY,
            articles      integer NOT NULL CHECK (articles >= 0),
            -- Mesures de chaque modèle, langue par langue, face à la classe majoritaire
            scores        jsonb NOT NULL,
            seed          integer NOT NULL,
            mlflow_run_id text NOT NULL,
            started_by    uuid NOT NULL,
            finished_at   timestamptz NOT NULL
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE sentiment_runs")
    op.execute("DROP TABLE article_sentiments")
