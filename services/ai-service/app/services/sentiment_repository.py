"""Les titres analysés et les analyses (tables `article_sentiments`, `sentiment_runs`)."""

import json
from dataclasses import asdict, dataclass
from datetime import date, datetime, timedelta
from uuid import UUID

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.ai_datasets import DatasetCode
from app.domain.sentiment import ROLLING_DAYS, AnalysedArticle, DailySentiment, SentimentScores
from app.domain.trend_features import TrendDataset, with_sentiment
from app.ml.sentiment_models import LanguageScores
from app.services.dataset_settings_repository import DatasetSettingsRepository

# Les éditeurs cités à l'écran : au-delà, la liste ne dit plus rien
MAX_PUBLISHERS = 8
COLUMNS = """
    article_id, title, link, publisher, published_at, language, symbols,
    positive, neutral, negative
"""


@dataclass(frozen=True)
class NewsCoverage:
    titles: int
    first_day: date
    last_day: date
    publishers: list[tuple[str, int]]


@dataclass(frozen=True)
class SentimentRun:
    id: UUID
    articles: int
    scores: list[LanguageScores]
    seed: int
    mlflow_run_id: str
    finished_at: datetime


def _article(row: RowMapping) -> AnalysedArticle:
    return AnalysedArticle(
        article_id=row["article_id"],
        title=row["title"],
        link=row["link"],
        publisher=row["publisher"],
        published_at=row["published_at"],
        language=row["language"],
        symbols=tuple(row["symbols"]),
        scores=SentimentScores(row["positive"], row["neutral"], row["negative"]),
    )


class SentimentRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def last_article_id(self) -> int:
        with self.engine.connect() as connection:
            last: int = connection.execute(
                text("SELECT coalesce(max(article_id), 0) FROM article_sentiments")
            ).scalar_one()
        return last

    def save(self, articles: list[AnalysedArticle], model_of: dict[str, str], at: datetime) -> None:
        if not articles:
            return
        rows = [
            {
                "article_id": article.article_id,
                "title": article.title,
                "link": article.link,
                "publisher": article.publisher,
                "published_at": article.published_at,
                "language": article.language,
                "symbols": list(article.symbols),
                "positive": article.scores.positive,
                "neutral": article.scores.neutral,
                "negative": article.scores.negative,
                "score": max(-1.0, min(1.0, article.scores.score)),
                "label": article.scores.label,
                "model": model_of[article.language],
                "scored_at": at,
            }
            for article in articles
        ]
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO article_sentiments (article_id, title, link, publisher,
                        published_at, language, symbols, positive, neutral, negative, score,
                        label, model, scored_at)
                    VALUES (:article_id, :title, :link, :publisher, :published_at, :language,
                        :symbols, :positive, :neutral, :negative, :score, :label, :model,
                        :scored_at)
                    ON CONFLICT (article_id) DO NOTHING
                    """
                ),
                rows,
            )

    def daily_of(self, symbol: str, since: date) -> list[DailySentiment]:
        """Le sentiment d'un actif, jour par jour : moyenne de ses titres (F-AI-11)."""
        return self._daily(
            "symbols @> ARRAY[CAST(:symbol AS text)] AND", {"symbol": symbol, "since": since}
        )

    def daily_of_market(self, since: date) -> list[DailySentiment]:
        """Le sentiment de tout le marché, jour par jour : moyenne de tous les titres."""
        return self._daily("", {"since": since})

    def _daily(self, condition: str, parameters: dict[str, object]) -> list[DailySentiment]:
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        f"""
                        SELECT (published_at AT TIME ZONE 'UTC')::date AS day,
                               avg(score) AS score,
                               count(*) AS articles,
                               count(*) FILTER (WHERE label = 'positive') AS positive,
                               count(*) FILTER (WHERE label = 'neutral') AS neutral,
                               count(*) FILTER (WHERE label = 'negative') AS negative
                        FROM article_sentiments
                        WHERE {condition} (published_at AT TIME ZONE 'UTC')::date >= :since
                        GROUP BY 1 ORDER BY 1
                        """  # noqa: S608
                    ),
                    parameters,
                )
                .mappings()
                .all()
            )
        return [DailySentiment(**row) for row in rows]

    def is_used(self) -> bool:
        """Faux quand l'administrateur a écarté ce jeu des entraînements (ADM-04)."""
        return DatasetSettingsRepository(self.engine).is_used(DatasetCode.NEWS_SENTIMENT)

    def add_to(self, dataset: TrendDataset, symbol: str) -> TrendDataset:
        """Le sentiment connu avant chaque séance d'un jeu de tendance (F-AI-13).

        Écarté par l'administrateur, il vaut zéro partout, comme une séance sans titre.
        """
        if not self.is_used():
            return dataset
        since = date.fromisoformat(dataset.days[0]) - timedelta(days=ROLLING_DAYS)
        return with_sentiment(dataset, self.daily_of(symbol, since), self.daily_of_market(since))

    def find_article(self, article_id: int) -> AnalysedArticle | None:
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM article_sentiments "  # noqa: S608
                        "WHERE article_id = :article_id"
                    ),
                    {"article_id": article_id},
                )
                .mappings()
                .one_or_none()
            )
        return None if row is None else _article(row)

    def latest_of(self, symbol: str, limit: int) -> list[AnalysedArticle]:
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM article_sentiments "  # noqa: S608
                        "WHERE symbols @> ARRAY[CAST(:symbol AS text)] "
                        "ORDER BY published_at DESC, article_id DESC LIMIT :limit"
                    ),
                    {"symbol": symbol, "limit": limit},
                )
                .mappings()
                .all()
            )
        return [_article(row) for row in rows]

    def between(self, first: datetime, last: datetime) -> list[AnalysedArticle]:
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        f"SELECT {COLUMNS} FROM article_sentiments "  # noqa: S608
                        "WHERE published_at >= :first AND published_at < :last"
                    ),
                    {"first": first, "last": last},
                )
                .mappings()
                .all()
            )
        return [_article(row) for row in rows]

    def insert_run(self, connection: Connection, run: SentimentRun, started_by: UUID) -> None:
        connection.execute(
            text(
                """
                INSERT INTO sentiment_runs (id, articles, scores, seed, mlflow_run_id, started_by,
                                            finished_at)
                VALUES (:id, :articles, CAST(:scores AS jsonb), :seed, :mlflow_run_id,
                        :started_by, :finished_at)
                """
            ),
            {
                "id": run.id,
                "articles": run.articles,
                "scores": json.dumps([asdict(item) for item in run.scores]),
                "seed": run.seed,
                "mlflow_run_id": run.mlflow_run_id,
                "started_by": started_by,
                "finished_at": run.finished_at,
            },
        )

    def latest_run(self) -> SentimentRun | None:
        with self.engine.connect() as connection:
            row = (
                connection.execute(
                    text(
                        "SELECT id, articles, scores, seed, mlflow_run_id, finished_at "
                        "FROM sentiment_runs ORDER BY finished_at DESC LIMIT 1"
                    )
                )
                .mappings()
                .first()
            )
        if row is None:
            return None
        return SentimentRun(
            id=row["id"],
            articles=row["articles"],
            scores=[LanguageScores(**item) for item in row["scores"]],
            seed=row["seed"],
            mlflow_run_id=row["mlflow_run_id"],
            finished_at=row["finished_at"],
        )

    def coverage(self) -> NewsCoverage | None:
        """Les titres analysés, leurs dates et leurs éditeurs, du plus cité au moins cité."""
        with self.engine.connect() as connection:
            rows = connection.execute(
                text(
                    "SELECT publisher, count(*) AS titles, min(published_at) AS first_at, "
                    "max(published_at) AS last_at FROM article_sentiments "
                    "GROUP BY publisher ORDER BY titles DESC, publisher"
                )
            ).all()
        if not rows:
            return None
        return NewsCoverage(
            titles=sum(row.titles for row in rows),
            first_day=min(row.first_at for row in rows).date(),
            last_day=max(row.last_at for row in rows).date(),
            publishers=[(row.publisher, row.titles) for row in rows[:MAX_PUBLISHERS]],
        )

    def count(self) -> int:
        with self.engine.connect() as connection:
            total: int = connection.execute(
                text("SELECT count(*) FROM article_sentiments")
            ).scalar_one()
        return total
