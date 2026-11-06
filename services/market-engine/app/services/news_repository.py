"""Flux et articles d'actualité enregistrés (tables `news_feeds`, `news_articles`)."""

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import Engine, RowMapping, text

from app.domain.news import (
    FeedItem,
    NewsArticle,
    NewsFeed,
    NewsKeyword,
    NewsTheme,
    instruments_cited,
    secure_link,
)
from app.domain.text_search import ACCENTED, PLAIN


@dataclass(frozen=True, slots=True)
class NewsFilters:
    """Ce que le lecteur a choisi ; un filtre vide ne restreint rien.

    `symbols` et `zones` : les titres d'un de ces instruments (son flux, ou cité dans le titre) ou
    de leurs zones monétaires. `class_symbols` et `class_themes` : ceux d'une classe d'actifs.
    `title_pattern` : motif `LIKE` comparé au titre sans casse ni accents (`like_pattern`).
    """

    symbols: tuple[str, ...] = ()
    zones: tuple[str, ...] = ()
    source: str | None = None
    language: str | None = None
    theme: NewsTheme | None = None
    class_symbols: tuple[str, ...] = field(default_factory=tuple)
    class_themes: tuple[NewsTheme, ...] = field(default_factory=tuple)
    published_after: datetime | None = None
    published_before: datetime | None = None
    title_pattern: str | None = None

    @property
    def is_by_class(self) -> bool:
        return bool(self.class_symbols or self.class_themes)


@dataclass(frozen=True, slots=True)
class NewsSourceChoice:
    code: str
    name: str


@dataclass(frozen=True, slots=True)
class ArticleForAnalysis:
    """Un titre à analyser (IA-SNT-01) : jamais le texte de l'article, qui n'est pas stocké."""

    id: int
    title: str
    link: str
    publisher: str
    published_at: datetime
    language: str
    symbols: tuple[str, ...]


class NewsRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def articles_after(self, after_id: int, limit: int) -> list[ArticleForAnalysis]:
        """Les articles suivants, du plus ancien au plus récent : ai-service reprend là."""
        query = text(
            """
            SELECT a.id, a.title, a.link, a.published_at, a.symbols, f.publisher, f.language
            FROM news_articles a
            JOIN news_feeds f ON f.code = a.feed_code
            WHERE a.id > :after_id
            ORDER BY a.id
            LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"after_id": after_id, "limit": limit}).mappings()
            return [
                ArticleForAnalysis(
                    id=row["id"],
                    title=row["title"],
                    link=secure_link(row["link"]),
                    publisher=row["publisher"],
                    published_at=row["published_at"],
                    language=row["language"],
                    symbols=tuple(row["symbols"]),
                )
                for row in rows
            ]

    def active_feeds(self) -> list[NewsFeed]:
        query = text(
            """
            SELECT code, source, publisher, url, language, symbols, zones, theme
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
                theme=NewsTheme(row["theme"]),
            )
            for row in rows
        ]

    def keywords(self) -> list[NewsKeyword]:
        """Mots qui relient un titre aux instruments actifs qu'il cite."""
        query = text(
            """
            SELECT k.symbol, k.keyword, k.is_case_sensitive
            FROM news_keywords k JOIN instruments i ON i.symbol = k.symbol
            WHERE i.is_active ORDER BY k.symbol, k.keyword
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).all()
        return [
            NewsKeyword(symbol, keyword, is_case_sensitive)
            for symbol, keyword, is_case_sensitive in rows
        ]

    def sources_without_archiving(self) -> set[str]:
        """Sources dont l'éditeur interdit d'archiver le flux (le FT)."""
        query = text("SELECT code FROM data_sources WHERE NOT is_archiving_allowed")
        with self.engine.connect() as connection:
            return set(connection.execute(query).scalars())

    def keep_only(self, feed_code: str, links: Sequence[str]) -> int:
        """Retire les titres du flux qui n'y sont plus (éditeur qui interdit l'archivage)."""
        with self.engine.begin() as connection:
            result = connection.execute(
                text(
                    "DELETE FROM news_articles WHERE feed_code = :feed "
                    "AND NOT (link = ANY(CAST(:links AS text[])))"
                ),
                {"feed": feed_code, "links": list(links)},
            )
        return result.rowcount

    def save(
        self,
        feed: NewsFeed,
        items: Sequence[FeedItem],
        fetched_at: datetime,
        keywords: Sequence[NewsKeyword] = (),
    ) -> None:
        """Enregistre les articles du flux, reliés aux instruments du flux et à ceux que cite
        leur titre. Un article déjà connu (même lien, souvent repris par plusieurs flux Yahoo)
        garde sa première version et réunit les étiquettes."""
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
                        "symbols": sorted(
                            {*feed.symbols, *instruments_cited(item.title, keywords)}
                        ),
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

    def latest(self, limit: int, filters: NewsFilters) -> list[NewsArticle]:
        """Articles les plus récents qui passent les filtres."""
        query = text(
            """
            SELECT a.title, a.link, a.published_at, a.feed_code, a.symbols, a.zones,
                   f.publisher, f.source, f.language, f.theme,
                   coalesce(s.attribution, f.publisher) AS attribution
            FROM news_articles a
            JOIN news_feeds f ON f.code = a.feed_code
            JOIN data_sources s ON s.code = f.source
            WHERE f.is_active
              AND (cardinality(CAST(:symbols AS text[])) = 0
                   OR a.symbols && CAST(:symbols AS text[])
                   OR a.zones && CAST(:zones AS text[]))
              AND (CAST(:source AS text) IS NULL OR f.source = :source)
              AND (CAST(:language AS text) IS NULL OR f.language = :language)
              AND (CAST(:theme AS text) IS NULL OR f.theme = :theme)
              AND (NOT :is_by_class
                   OR a.symbols && CAST(:class_symbols AS text[])
                   OR f.theme = ANY(CAST(:class_themes AS text[])))
              AND (CAST(:published_after AS timestamptz) IS NULL
                   OR a.published_at >= :published_after)
              AND (CAST(:published_before AS timestamptz) IS NULL
                   OR a.published_at <= :published_before)
              AND (CAST(:title_pattern AS text) IS NULL
                   OR translate(lower(a.title), :accented, :plain) LIKE :title_pattern
                      ESCAPE '\\')
            ORDER BY a.published_at DESC, a.id DESC
            LIMIT :limit
            """
        )
        parameters = {
            "symbols": list(filters.symbols),
            "zones": list(filters.zones),
            "source": filters.source,
            "language": filters.language,
            "theme": None if filters.theme is None else filters.theme.value,
            "is_by_class": filters.is_by_class,
            "class_symbols": list(filters.class_symbols),
            "class_themes": [theme.value for theme in filters.class_themes],
            "published_after": filters.published_after,
            "published_before": filters.published_before,
            "title_pattern": filters.title_pattern,
            "accented": ACCENTED,
            "plain": PLAIN,
            "limit": limit,
        }
        with self.engine.connect() as connection:
            rows = connection.execute(query, parameters).mappings()
            return [_to_article(row) for row in rows]

    def source_choices(self) -> list[NewsSourceChoice]:
        """Sources des flux actifs, pour le filtre « Source »."""
        query = text(
            """
            SELECT DISTINCT s.code, s.name FROM news_feeds f
            JOIN data_sources s ON s.code = f.source
            WHERE f.is_active ORDER BY s.name
            """
        )
        with self.engine.connect() as connection:
            return [NewsSourceChoice(code, name) for code, name in connection.execute(query)]

    def languages(self) -> list[str]:
        """Langues des flux actifs, pour le filtre « Langue »."""
        query = text("SELECT DISTINCT language FROM news_feeds WHERE is_active ORDER BY language")
        with self.engine.connect() as connection:
            return list(connection.execute(query).scalars())

    def oldest_published_at(self) -> datetime | None:
        """Le plus ancien article gardé : avant lui, chercher ne trouverait rien."""
        with self.engine.connect() as connection:
            oldest: datetime | None = connection.execute(
                text("SELECT min(published_at) FROM news_articles")
            ).scalar_one()
        return oldest

    def last_collected_at(self) -> datetime | None:
        with self.engine.connect() as connection:
            value: datetime | None = connection.execute(
                text("SELECT max(last_fetched_at) FROM news_feeds WHERE last_error IS NULL")
            ).scalar()
        return value


def _to_article(row: RowMapping) -> NewsArticle:
    return NewsArticle(
        title=row["title"],
        link=secure_link(row["link"]),
        published_at=row["published_at"],
        feed_code=row["feed_code"],
        publisher=row["publisher"],
        source=row["source"],
        attribution=row["attribution"],
        language=row["language"],
        theme=NewsTheme(row["theme"]),
        symbols=tuple(row["symbols"]),
        zones=tuple(row["zones"]),
    )
