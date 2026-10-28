"""Flux et articles d'actualité enregistrés (tables `news_feeds`, `news_articles`)."""

from collections.abc import Sequence
from datetime import datetime

from sqlalchemy import Engine, RowMapping, text

from app.domain.news import FeedItem, NewsArticle, NewsFeed


class NewsRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def active_feeds(self) -> list[NewsFeed]:
        query = text(
            """
            SELECT code, source, publisher, url, language, symbols, zones
            FROM news_feeds WHERE is_active ORDER BY code
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [
            NewsFeed(
                code=row["code"],
                source=row["source"],
                publisher=row["publisher"],
                url=row["url"],
                language=row["language"],
                symbols=tuple(row["symbols"]),
                zones=tuple(row["zones"]),
            )
            for row in rows
        ]

    def save(self, feed: NewsFeed, items: Sequence[FeedItem], fetched_at: datetime) -> None:
        """Enregistre les articles du flux. Un article déjà connu (même lien, souvent repris
        par plusieurs flux Yahoo) garde sa première version et réunit les étiquettes."""
        if not items:
            return
        statement = text(
            """
            INSERT INTO news_articles
                (link, title, published_at, feed_code, symbols, zones, fetched_at)
            VALUES (:link, :title, :published_at, :feed_code, :symbols, :zones, :fetched_at)
            ON CONFLICT (link) DO UPDATE SET
                symbols = ARRAY(
                    SELECT DISTINCT unnest(news_articles.symbols || EXCLUDED.symbols) ORDER BY 1
                ),
                zones = ARRAY(
                    SELECT DISTINCT unnest(news_articles.zones || EXCLUDED.zones) ORDER BY 1
                )
            """
        )
        with self.engine.begin() as connection:
            connection.execute(
                statement,
                [
                    {
                        "link": item.link,
                        "title": item.title,
                        "published_at": item.published_at,
                        "feed_code": feed.code,
                        "symbols": list(feed.symbols),
                        "zones": list(feed.zones),
                        "fetched_at": fetched_at,
                    }
                    for item in items
                ],
            )

    def record_fetch(self, feed_code: str, at: datetime, error: str | None) -> None:
        """Dernière lecture du flux, et son erreur éventuelle (vue par l'administrateur)."""
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    "UPDATE news_feeds SET last_fetched_at = :at, last_error = :error "
                    "WHERE code = :code"
                ),
                {"at": at, "error": error, "code": feed_code},
            )

    def purge_published_before(self, cutoff: datetime) -> int:
        with self.engine.begin() as connection:
            result = connection.execute(
                text("DELETE FROM news_articles WHERE published_at < :cutoff"),
                {"cutoff": cutoff},
            )
        return result.rowcount

    def latest(
        self, limit: int, symbol: str | None = None, zones: Sequence[str] = ()
    ) -> list[NewsArticle]:
        """Articles les plus récents ; avec `symbol`, ceux de l'instrument ou de ses zones."""
        query = text(
            """
            SELECT a.title, a.link, a.published_at, a.feed_code, a.symbols, a.zones,
                   f.publisher, f.source, f.language
            FROM news_articles a JOIN news_feeds f ON f.code = a.feed_code
            WHERE f.is_active
              AND (CAST(:symbol AS text) IS NULL
                   OR a.symbols @> ARRAY[CAST(:symbol AS text)]
                   OR a.zones && CAST(:zones AS text[]))
            ORDER BY a.published_at DESC, a.id DESC
            LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(
                query, {"symbol": symbol, "zones": list(zones), "limit": limit}
            ).mappings()
            return [_to_article(row) for row in rows]

    def last_collected_at(self) -> datetime | None:
        with self.engine.connect() as connection:
            value: datetime | None = connection.execute(
                text("SELECT max(last_fetched_at) FROM news_feeds WHERE last_error IS NULL")
            ).scalar()
        return value


def _to_article(row: RowMapping) -> NewsArticle:
    return NewsArticle(
        title=row["title"],
        link=row["link"],
        published_at=row["published_at"],
        feed_code=row["feed_code"],
        publisher=row["publisher"],
        source=row["source"],
        language=row["language"],
        symbols=tuple(row["symbols"]),
        zones=tuple(row["zones"]),
    )
