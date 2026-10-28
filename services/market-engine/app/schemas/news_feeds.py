"""Schémas de l'administration des flux d'actualités (ADM-02, ADR-007 D19)."""

from datetime import datetime
from typing import Annotated

from pydantic import Field

from app.domain.feed_address import FEED_CODE_PATTERN, MAX_FEED_ADDRESS_LENGTH
from app.domain.instrument import SYMBOL_PATTERN
from app.domain.news import FeedLanguage, NewsTheme, NewsZone
from app.schemas.catalogue import CamelModel
from app.services.news_feed_admin_service import AdminFeed, FeedDefinition, FeedsView

MAX_PUBLISHER_LENGTH = 80
MAX_FEED_SYMBOLS = 30
SOURCE_CODE_PATTERN = r"^[A-Z][A-Z_]{1,39}$"
SymbolText = Annotated[str, Field(pattern=SYMBOL_PATTERN.pattern, examples=["KO"])]


class NewsFeedResponse(CamelModel):
    code: str = Field(examples=["ECB_PRESS"])
    source: str = Field(description="Source citée sous les titres (table des sources)")
    publisher: str = Field(examples=["Banque centrale européenne"])
    url: str = Field(examples=["https://www.ecb.europa.eu/rss/press.html"])
    language: FeedLanguage
    symbols: list[str] = Field(description="Instruments concernés par les titres")
    zones: list[NewsZone] = Field(description="Zones monétaires concernées par les titres")
    theme: NewsTheme = Field(description="De quoi parlent les titres")
    is_active: bool = Field(description="Faux : flux archivé, ni lu ni affiché")
    last_fetched_at: datetime | None = Field(description="Dernière lecture (toutes les 15 min)")
    last_error: str | None = Field(description="Erreur de la dernière lecture, s'il y en a une")
    article_count: int = Field(description="Titres gardés (90 jours)")
    version: int = Field(description="À renvoyer avec une modification (contrôle des conflits)")
    updated_at: datetime


class RssSourceResponse(CamelModel):
    code: str
    name: str


class NewsFeedsResponse(CamelModel):
    feeds: list[NewsFeedResponse]
    sources: list[RssSourceResponse] = Field(description="Sources que l'on peut citer")


class NewsFeedDefinition(CamelModel):
    source: str = Field(pattern=SOURCE_CODE_PATTERN, examples=["ECB_RSS"])
    publisher: str = Field(min_length=1, max_length=MAX_PUBLISHER_LENGTH)
    url: str = Field(min_length=1, max_length=MAX_FEED_ADDRESS_LENGTH)
    language: FeedLanguage
    symbols: list[SymbolText] = Field(default_factory=list, max_length=MAX_FEED_SYMBOLS)
    zones: list[NewsZone] = Field(default_factory=list)
    theme: NewsTheme = Field(description="De quoi parlent les titres")

    def definition(self) -> FeedDefinition:
        return FeedDefinition(
            source=self.source,
            publisher=self.publisher.strip(),
            url=self.url.strip(),
            language=self.language,
            symbols=tuple(dict.fromkeys(self.symbols)),
            zones=tuple(dict.fromkeys(self.zones)),
            theme=self.theme,
        )


class NewsFeedCreate(NewsFeedDefinition):
    code: str = Field(pattern=FEED_CODE_PATTERN.pattern, examples=["BIS_PRESS"])


class NewsFeedUpdate(NewsFeedDefinition):
    version: int = Field(ge=1, description="Version lue : 409 si le flux a changé depuis")


class NewsFeedStatusUpdate(CamelModel):
    is_active: bool = Field(description="Faux pour archiver, vrai pour réactiver")
    version: int = Field(ge=1)


def to_feed_response(feed: AdminFeed) -> NewsFeedResponse:
    definition = feed.definition
    return NewsFeedResponse(
        code=feed.code,
        source=definition.source,
        publisher=definition.publisher,
        url=definition.url,
        language=definition.language,
        symbols=list(definition.symbols),
        zones=list(definition.zones),
        theme=definition.theme,
        is_active=feed.is_active,
        last_fetched_at=feed.last_fetched_at,
        last_error=feed.last_error,
        article_count=feed.article_count,
        version=feed.version,
        updated_at=feed.updated_at,
    )


def to_feeds_response(view: FeedsView) -> NewsFeedsResponse:
    return NewsFeedsResponse(
        feeds=[to_feed_response(feed) for feed in view.feeds],
        sources=[RssSourceResponse(code=source.code, name=source.name) for source in view.sources],
    )
