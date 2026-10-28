"""Flux d'actualités gérés par l'administrateur (ADM-02, ADR-007 D19).

Liste, création, modification, archivage et réactivation. Chaque action :
- respecte les règles des flux (adresse publique en HTTPS, source RSS citée, instruments connus) ;
- est refusée si le flux a changé depuis sa lecture (version, 409) ;
- est inscrite dans la boîte d'envoi du journal d'audit, dans la même transaction.
Un flux ajouté ou modifié est lu à la prochaine collecte (toutes les 15 minutes).
"""

from dataclasses import dataclass, fields
from datetime import datetime

from sqlalchemy import Connection, Engine, RowMapping, text
from sqlalchemy.exc import IntegrityError

from app.domain.feed_address import feed_address_problem
from app.domain.news import FeedLanguage, NewsTheme, NewsZone
from app.services.audit_outbox import Author, record_action
from app.services.errors import ConflictError, NotFoundError, RuleViolationError

AUDIT_TARGET_TYPE = "NEWS_FEED"
CREATED = "NEWS_FEED_CREATED"
UPDATED = "NEWS_FEED_UPDATED"
STATUS_CHANGED = "NEWS_FEED_STATUS_CHANGED"
RSS_SOURCE_KIND = "RSS"
NO_VALUE = "—"


@dataclass(frozen=True, slots=True)
class FeedDefinition:
    """Ce que l'administrateur saisit : la source citée, l'éditeur, l'adresse, la langue, et ce
    que les titres concernent (instruments, zones monétaires)."""

    source: str
    publisher: str
    url: str
    language: FeedLanguage
    symbols: tuple[str, ...]
    zones: tuple[NewsZone, ...]
    theme: NewsTheme = NewsTheme.MARKETS


@dataclass(frozen=True, slots=True)
class AdminFeed:
    code: str
    definition: FeedDefinition
    is_active: bool
    last_fetched_at: datetime | None
    last_error: str | None
    article_count: int
    version: int
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class RssSource:
    code: str
    name: str


@dataclass(frozen=True, slots=True)
class FeedsView:
    feeds: list[AdminFeed]
    sources: list[RssSource]


FEED_QUERY = """
    SELECT f.code, f.source, f.publisher, f.url, f.language, f.symbols, f.zones, f.theme,
           f.is_active,
           f.last_fetched_at, f.last_error, f.version, f.updated_at,
           (SELECT count(*) FROM news_articles a WHERE a.feed_code = f.code) AS article_count
    FROM news_feeds f
"""


class NewsFeedAdminService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def current(self) -> FeedsView:
        with self.engine.connect() as connection:
            rows = connection.execute(text(FEED_QUERY + " ORDER BY f.code")).mappings().all()
            sources = connection.execute(
                text("SELECT code, name FROM data_sources WHERE kind = :kind ORDER BY name"),
                {"kind": RSS_SOURCE_KIND},
            ).all()
        return FeedsView(
            feeds=[_to_feed(row) for row in rows],
            sources=[RssSource(code, name) for code, name in sources],
        )

    def create(self, code: str, definition: FeedDefinition, author: Author) -> AdminFeed:
        with self.engine.begin() as connection:
            self._check(connection, definition)
            if _find(connection, code, lock=False) is not None:
                raise ConflictError(
                    "NEWS_FEED_CODE_TAKEN",
                    f"Un flux porte déjà le code {code} : choisissez-en un autre.",
                )
            _check_url_free(connection, definition.url, code)
            try:
                connection.execute(
                    text(
                        """
                        INSERT INTO news_feeds (code, source, publisher, url, language, symbols,
                                                zones, theme, updated_by, updated_at)
                        VALUES (:code, :source, :publisher, :url, :language, :symbols,
                                :zones, :theme, :user_id, :now)
                        """
                    ),
                    {
                        "code": code,
                        **_columns(definition),
                        "user_id": author.user.user_id,
                        "now": author.now,
                    },
                )
            except IntegrityError as error:
                # Deux créations simultanées : la seconde trouve le code ou l'adresse déjà pris
                raise ConflictError(
                    "NEWS_FEED_CODE_TAKEN",
                    "Ce code ou cette adresse vient d'être pris par un autre flux : "
                    "rechargez la page.",
                ) from error
            details = {"publisher": definition.publisher, "url": definition.url}
            record_action(connection, author, CREATED, (AUDIT_TARGET_TYPE, code), details)
        return self._feed(code)

    def update(
        self, code: str, definition: FeedDefinition, expected_version: int, author: Author
    ) -> AdminFeed:
        with self.engine.begin() as connection:
            current = _existing(connection, code, expected_version)
            self._check(connection, definition)
            _check_url_free(connection, definition.url, code)
            details = _changes(current.definition, definition)
            if details:
                connection.execute(
                    text(
                        """
                        UPDATE news_feeds
                        SET source = :source, publisher = :publisher, url = :url,
                            language = :language, symbols = :symbols, zones = :zones,
                            theme = :theme,
                            last_error = NULL, version = version + 1, updated_by = :user_id,
                            updated_at = :now
                        WHERE code = :code
                        """
                    ),
                    {
                        "code": code,
                        **_columns(definition),
                        "user_id": author.user.user_id,
                        "now": author.now,
                    },
                )
                record_action(connection, author, UPDATED, (AUDIT_TARGET_TYPE, code), details)
        return self._feed(code)

    def set_active(
        self, code: str, is_active: bool, expected_version: int, author: Author
    ) -> AdminFeed:
        """Archiver (`False`) arrête la lecture et retire les titres du fil ; réactiver les rend."""
        with self.engine.begin() as connection:
            current = _existing(connection, code, expected_version)
            if current.is_active != is_active:
                connection.execute(
                    text(
                        """
                        UPDATE news_feeds
                        SET is_active = :is_active, version = version + 1,
                            updated_by = :user_id, updated_at = :now
                        WHERE code = :code
                        """
                    ),
                    {
                        "is_active": is_active,
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "code": code,
                    },
                )
                details = {"isActive": f"{_flag(current.is_active)} → {_flag(is_active)}"}
                record_action(
                    connection, author, STATUS_CHANGED, (AUDIT_TARGET_TYPE, code), details
                )
        return self._feed(code)

    def _feed(self, code: str) -> AdminFeed:
        with self.engine.connect() as connection:
            feed = _find(connection, code, lock=False)
        if feed is None:
            raise _not_found(code)
        return feed

    def _check(self, connection: Connection, definition: FeedDefinition) -> None:
        problem = feed_address_problem(definition.url)
        if problem is not None:
            raise RuleViolationError("FEED_ADDRESS_NOT_ALLOWED", problem)
        kind = connection.execute(
            text("SELECT kind FROM data_sources WHERE code = :code"), {"code": definition.source}
        ).scalar()
        if kind != RSS_SOURCE_KIND:
            raise RuleViolationError(
                "SOURCE_NOT_RSS", "Citez l'une des sources de flux RSS proposées."
            )
        known = set(
            connection.execute(
                text("SELECT symbol FROM instruments WHERE is_active AND symbol = ANY(:symbols)"),
                {"symbols": list(definition.symbols)},
            ).scalars()
        )
        unknown = [symbol for symbol in definition.symbols if symbol not in known]
        if unknown:
            raise RuleViolationError(
                "UNKNOWN_SYMBOL", f"Aucun instrument actif ne porte le symbole {unknown[0]}."
            )


def _find(connection: Connection, code: str, *, lock: bool) -> AdminFeed | None:
    query = FEED_QUERY + " WHERE f.code = :code" + (" FOR UPDATE OF f" if lock else "")
    row = connection.execute(text(query), {"code": code}).mappings().one_or_none()
    return None if row is None else _to_feed(row)


def _existing(connection: Connection, code: str, expected_version: int) -> AdminFeed:
    feed = _find(connection, code, lock=True)
    if feed is None:
        raise _not_found(code)
    if feed.version != expected_version:
        raise ConflictError(
            "NEWS_FEED_CHANGED",
            "Le flux a été modifié entre-temps : rechargez la page, puis recommencez.",
        )
    return feed


def _check_url_free(connection: Connection, url: str, code: str) -> None:
    owner = connection.execute(
        text("SELECT code FROM news_feeds WHERE url = :url AND code <> :code"),
        {"url": url, "code": code},
    ).scalar()
    if owner is not None:
        raise ConflictError("NEWS_FEED_URL_TAKEN", f"Le flux {owner} lit déjà cette adresse.")


def _not_found(code: str) -> NotFoundError:
    return NotFoundError("NEWS_FEED_NOT_FOUND", f"Aucun flux ne porte le code {code}.")


def _columns(definition: FeedDefinition) -> dict[str, object]:
    return {
        "source": definition.source,
        "publisher": definition.publisher,
        "url": definition.url,
        "language": definition.language.value,
        "symbols": list(definition.symbols),
        "zones": [zone.value for zone in definition.zones],
        "theme": definition.theme.value,
    }


def _to_feed(row: RowMapping) -> AdminFeed:
    return AdminFeed(
        code=row["code"],
        definition=FeedDefinition(
            source=row["source"],
            publisher=row["publisher"],
            url=row["url"],
            language=FeedLanguage(row["language"]),
            symbols=tuple(row["symbols"]),
            zones=tuple(NewsZone(zone) for zone in row["zones"]),
            theme=NewsTheme(row["theme"]),
        ),
        is_active=row["is_active"],
        last_fetched_at=row["last_fetched_at"],
        last_error=row["last_error"],
        article_count=row["article_count"],
        version=row["version"],
        updated_at=row["updated_at"],
    )


def _changes(before: FeedDefinition, after: FeedDefinition) -> dict[str, str]:
    """Champs modifiés, « avant → après » : détails de l'action d'audit."""
    details = {}
    for field in fields(FeedDefinition):
        old, new = _text(getattr(before, field.name)), _text(getattr(after, field.name))
        if old != new:
            details[field.name] = f"{old} → {new}"
    return details


def _text(value: object) -> str:
    if isinstance(value, tuple | list):
        return ", ".join(str(item) for item in value) or NO_VALUE
    return str(value)


def _flag(is_active: bool) -> str:
    return "actif" if is_active else "archivé"
