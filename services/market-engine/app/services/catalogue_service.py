"""Cas d'usage du catalogue : places de cotation avec leur état, recherche d'instruments, fiche
d'un instrument avec ses liens officiels et leur dernière vérification (ADR-014 D7)."""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Protocol

from app.domain.catalogue_filter import (
    CatalogueFacets,
    CatalogueFilter,
    CatalogueSort,
    InstrumentPage,
    LiveState,
    QuoteFigures,
    day_move_of,
    filter_catalogue,
    page_of,
    sort_instruments,
)
from app.domain.instrument import AssetClass, Instrument, Market
from app.domain.instrument_search import SearchHit, search
from app.domain.price_provenance import natures_of
from app.domain.quote import DataSource as QuoteSource
from app.domain.session_summary import SessionSummary, summarize_session, tradable_now
from app.domain.trading_session import CalendarDay, MarketStatus
from app.services.candle_repository import CandleRepository
from app.services.catalogue_cache import ActiveCatalogue, CatalogueCache
from app.services.catalogue_repository import CatalogueRepository, IndexList, ReferencePrice
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.instrument_logo_repository import InstrumentLogoRepository, LogoCredit
from app.services.link_check_repository import LinkCheckRepository
from app.services.link_checker import LinkCheck
from app.services.official_links import (
    MARKET_SITES,
    OfficialLink,
    history_page_for,
    link_note_for,
    links_for,
)

# Jours fériés et séances écourtées annoncés à l'écran : ceux des 60 prochains jours
UPCOMING_CALENDAR_WINDOW = timedelta(days=60)


@dataclass(frozen=True, slots=True)
class MarketView:
    market: Market
    status: MarketStatus
    upcoming_days: list[CalendarDay]


@dataclass(frozen=True, slots=True)
class CheckedLink:
    """Un lien officiel et sa dernière vérification ; aucune tant qu'il n'a pas été vérifié."""

    link: OfficialLink
    check: LinkCheck | None


@dataclass(frozen=True, slots=True)
class HistoryOrigin:
    """D'où vient l'historique d'un instrument, sans relire ses bougies (ADR-035)."""

    source: DataSource
    first_day: date
    last_day: date
    sessions: int
    updated_at: datetime | None
    is_synthetic: bool
    official_page: CheckedLink | None


@dataclass(frozen=True, slots=True)
class InstrumentOrigin:
    """Ses liens officiels, jamais vides, et son historique."""

    links: list[CheckedLink]
    link_note: str | None
    history: HistoryOrigin | None


@dataclass(frozen=True, slots=True)
class InstrumentView:
    instrument: Instrument
    market: MarketView
    reference: ReferencePrice
    origin: InstrumentOrigin
    index_lists: list[IndexList]
    # D'où vient sa petite image (EXT-65) ; aucune : monogramme à l'écran
    logo: LogoCredit | None = None


class DayChanges(Protocol):
    """Variation du jour de chaque instrument, sur sa dernière cotation publiée."""

    def day_changes(self, symbols: Sequence[str]) -> dict[str, Decimal]: ...

    def quote_figures(self, symbols: Sequence[str]) -> dict[str, QuoteFigures]: ...

    def quote_sources(self, symbols: Sequence[str]) -> dict[str, QuoteSource]: ...


def describe_market(market: Market, now: datetime) -> MarketView:
    """État de la place maintenant, et les jours hors de l'ordinaire à venir (date locale)."""
    today = now.astimezone(market.schedule.timezone).date()
    upcoming = market.schedule.calendar_days_between(today, today + UPCOMING_CALENDAR_WINDOW)
    return MarketView(market, market.schedule.status_at(now), upcoming)


class CatalogueService:
    def __init__(
        self,
        repository: CatalogueRepository,
        link_checks: LinkCheckRepository,
        candles: CandleRepository,
        sources: DataSourceRepository,
        cache: CatalogueCache | None = None,
        logos: InstrumentLogoRepository | None = None,
    ) -> None:
        self.repository = repository
        self.logos = logos
        self.link_checks = link_checks
        self.candles = candles
        self.sources = sources
        self.cache = cache or CatalogueCache()

    def _active_catalogue(self) -> ActiveCatalogue:
        """Les instruments actifs, relus seulement quand le catalogue a changé (ADR-016 D11)."""
        return self.cache.active(
            self.repository.catalogue_version(),
            lambda: ActiveCatalogue(self.repository.list_instruments()),
        )

    def market_sites_checked_at(self) -> dict[str, datetime]:
        """La dernière lecture de chaque site officiel de place (ADR-014 D7)."""
        checks = self.link_checks.find_all(site.url for site in MARKET_SITES.values())
        return {url: check.checked_at for url, check in checks.items()}

    def describe_markets(self, now: datetime) -> list[MarketView]:
        return [describe_market(market, now) for market in self.repository.list_markets()]

    def summarize_session(self, at: datetime, is_schedule_enforced: bool) -> SessionSummary:
        """Places ouvertes et instruments négociables à l'heure des marchés `at`."""
        return summarize_session(
            self.repository.list_markets(),
            self._active_catalogue().instruments,
            at,
            is_schedule_enforced,
        )

    def live_state(self, at: datetime, is_schedule_enforced: bool, quotes: DayChanges) -> LiveState:
        """Les instruments négociables à l'heure des marchés `at` (même règle que l'exécution des
        ordres) et le sens de leur variation du jour, lu sur leur dernière cotation publiée : la
        variation que montre la liste (ADR-022 D10)."""
        instruments = self._active_catalogue().instruments
        symbols = [instrument.symbol for instrument in instruments]
        changes = quotes.day_changes(symbols)
        tradable = tradable_now(
            self.repository.list_markets(), instruments, at, is_schedule_enforced
        )
        return LiveState(
            tradable_now=frozenset(instrument.symbol for instrument in tradable),
            moves={
                symbol: move
                for symbol, change in changes.items()
                if (move := day_move_of(change)) is not None
            },
            figures=quotes.quote_figures(symbols),
            natures=natures_of(instruments, quotes.quote_sources(symbols)),
        )

    def real_share(self, live: LiveState) -> float:
        """Part des instruments actifs dont la valeur affichée est réelle (EXT-60)."""
        return live.real_share(self._active_catalogue().instruments)

    def page_instruments(
        self,
        catalogue_filter: CatalogueFilter,
        live: LiveState,
        page: int,
        size: int,
        sort: CatalogueSort | None = None,
    ) -> tuple[InstrumentPage, CatalogueFacets]:
        """Une page des instruments actifs qui passent les filtres, triés sur la colonne choisie ou,
        sans tri, les mieux trouvés d'abord, et les options de chaque filtre comptées avec les
        autres filtres choisis."""
        filtered = filter_catalogue(self._active_catalogue().instruments, catalogue_filter, live)
        instruments = (
            filtered.instruments
            if sort is None
            else sort_instruments(filtered.instruments, sort, live)
        )
        return page_of(instruments, page, size), filtered.facets

    def whole_catalogue_json(self, serialize: Callable[[list[Instrument]], bytes]) -> bytes:
        """Tous les instruments actifs, en JSON, reconstruits seulement quand le catalogue a
        changé (ADR-016 D11)."""
        return self.cache.whole_json(
            self.repository.catalogue_version(),
            lambda: serialize(self._active_catalogue().instruments),
        )

    def featured_catalogue_json(self, serialize: Callable[[list[Instrument]], bytes]) -> bytes:
        """Les instruments actifs du catalogue d'origine (`is_featured`, environ 60), en JSON :
        le bandeau des cotations n'a pas à lire le catalogue élargi entier (EXT-129)."""
        return self.cache.featured_json(
            self.repository.catalogue_version(),
            lambda: serialize(self._featured(self._active_catalogue().instruments)),
        )

    @staticmethod
    def _featured(instruments: list[Instrument]) -> list[Instrument]:
        return [instrument for instrument in instruments if instrument.is_featured]

    def search_instruments(
        self, asset_class: AssetClass | None, query: str | None, *, featured_only: bool = False
    ) -> list[Instrument]:
        """Les instruments d'une classe ; avec un texte, ceux qui y répondent, les mieux trouvés
        d'abord (symbole, nom, ISIN, secteur, fautes de frappe tolérées, ADR-022 D5)."""
        selected = [
            instrument
            for instrument in self._active_catalogue().instruments
            if (asset_class is None or instrument.asset_class is asset_class)
            and (not featured_only or instrument.is_featured)
        ]
        if query is None or not query.strip():
            return selected
        return [hit.instrument for hit in search(selected, query, len(selected))]

    def search_hits(self, query: str, limit: int) -> list[SearchHit]:
        """Les meilleurs résultats d'une recherche, avec ce qui a été trouvé (palette Ctrl+K)."""
        return search(self._active_catalogue().instruments, query, limit)

    def get_instrument(self, symbol: str, now: datetime) -> InstrumentView:
        instrument = self.repository.find_instrument(symbol)
        reference = self.repository.reference_of(symbol)
        if instrument is None or reference is None or not instrument.is_active:
            raise InstrumentNotFoundError(symbol)
        market = next(
            market
            for market in self.repository.list_markets()
            if market.code == instrument.market_code
        )
        return InstrumentView(
            instrument,
            describe_market(market, now),
            reference,
            self._origin(instrument),
            self.repository.index_lists_of(symbol),
            None if self.logos is None else self.logos.credit_of(symbol),
        )

    def origin_of(self, symbol: str) -> InstrumentOrigin:
        """Liens et historique d'un instrument, archivé ou non (administration)."""
        instrument = self.repository.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        return self._origin(instrument)

    def _origin(self, instrument: Instrument) -> InstrumentOrigin:
        links = links_for(instrument)
        page = history_page_for(instrument)
        urls = [link.url for link in links] + ([] if page is None else [page.url])
        checks = self.link_checks.find_all(urls)
        checked_page = None if page is None else CheckedLink(page, checks.get(page.url))
        return InstrumentOrigin(
            [CheckedLink(link, checks.get(link.url)) for link in links],
            link_note_for(instrument, links),
            self._history(instrument.symbol, checked_page),
        )

    def _history(self, symbol: str, page: CheckedLink | None) -> HistoryOrigin | None:
        bounds = self.candles.history_range_of(symbol)
        if bounds is None:
            return None
        return HistoryOrigin(
            source=self.sources.find_all([bounds.source])[0],
            first_day=bounds.first_day,
            last_day=bounds.last_day,
            sessions=bounds.sessions,
            updated_at=bounds.updated_at,
            is_synthetic=bounds.is_synthetic,
            official_page=page,
        )
