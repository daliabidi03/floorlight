"""Actualités affichées (UI-06, OBJ-03, ADR-011) : les plus récentes, filtrées.

Filtres : source, langue, thème, classe d'actifs, instruments. Pour un instrument : les titres de
son flux Yahoo Finance et ceux qui le citent ; pour une paire de devises ou une obligation, aussi
les communiqués des banques centrales de ses devises (et l'actualité tunisienne pour le dinar).
Pour plusieurs instruments (les positions d'un portefeuille) : les titres qui concernent l'un d'eux.
Pour une classe d'actifs : les titres qui citent un de ses instruments, et ceux des thèmes qui
en parlent (matières premières, devises…). Aussi : une période glissante (24 heures, 7 jours,
30 jours) et une recherche dans les titres (refonte 2, ADR-022 D10).
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime

from app.domain.instrument import AssetClass, Instrument
from app.domain.news import (
    NEWS_PERIOD_LENGTHS,
    NEWS_ZONE_OF_CURRENCY,
    THEMES_OF_CLASS,
    NewsArticle,
    NewsPeriod,
    NewsTheme,
)
from app.domain.text_search import like_pattern
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.news_repository import NewsFilters, NewsRepository, NewsSourceChoice


@dataclass(frozen=True, slots=True)
class NewsQuery:
    """Les filtres demandés par le lecteur ; vides par défaut."""

    symbols: tuple[str, ...] = ()
    source: str | None = None
    language: str | None = None
    theme: NewsTheme | None = None
    asset_class: AssetClass | None = None
    period: NewsPeriod | None = None
    title: str | None = None


@dataclass(frozen=True, slots=True)
class NewsOverview:
    articles: list[NewsArticle]
    sources: list[DataSource]
    last_collected_at: datetime | None


@dataclass(frozen=True, slots=True)
class NewsChoices:
    """Valeurs possibles des filtres : sources et langues des flux actifs."""

    sources: list[NewsSourceChoice]
    languages: list[str]


class NewsService:
    def __init__(
        self,
        news: NewsRepository,
        catalogue: CatalogueRepository,
        sources: DataSourceRepository,
        clock: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self.news = news
        self.catalogue = catalogue
        self.sources = sources
        self.clock = clock

    def headlines(self, limit: int, query: NewsQuery) -> NewsOverview:
        articles = self.news.latest(limit, self._filters(query))
        cited = {article.source for article in articles}
        return NewsOverview(articles, self.sources.find_all(cited), self.news.last_collected_at())

    def choices(self) -> NewsChoices:
        return NewsChoices(self.news.source_choices(), self.news.languages())

    def _filters(self, query: NewsQuery) -> NewsFilters:
        zones: dict[str, None] = {}
        for symbol in query.symbols:
            instrument = self.catalogue.find_instrument(symbol)
            if instrument is None:
                raise InstrumentNotFoundError(symbol)
            zones.update(dict.fromkeys(_zones_of(instrument)))
        class_symbols: tuple[str, ...] = ()
        class_themes: tuple[NewsTheme, ...] = ()
        if query.asset_class is not None:
            class_symbols = tuple(
                instrument.symbol
                for instrument in self.catalogue.list_instruments(query.asset_class)
            )
            class_themes = THEMES_OF_CLASS[query.asset_class]
        return NewsFilters(
            symbols=query.symbols,
            zones=tuple(zones),
            source=query.source,
            language=query.language,
            theme=query.theme,
            class_symbols=class_symbols,
            class_themes=class_themes,
            published_after=(
                None if query.period is None else self.clock() - NEWS_PERIOD_LENGTHS[query.period]
            ),
            title_pattern=None if query.title is None else like_pattern(query.title),
        )


def _zones_of(instrument: Instrument) -> tuple[str, ...]:
    """Zones monétaires dont les communiqués concernent l'instrument."""
    attributes = instrument.attributes
    if instrument.asset_class is AssetClass.FOREX:
        currencies = [str(attributes["baseCurrency"]), str(attributes["quoteCurrency"])]
    elif instrument.asset_class is AssetClass.BOND:
        currencies = [str(attributes["curveCurrency"])]
    elif instrument.asset_class is AssetClass.INDEX:
        currencies = [instrument.currency]
    else:
        return ()
    zones = (NEWS_ZONE_OF_CURRENCY.get(currency) for currency in currencies)
    return tuple(zone.value for zone in zones if zone is not None)
