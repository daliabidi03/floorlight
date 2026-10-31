"""Cas d'usage du catalogue : places de cotation avec leur état, recherche d'instruments, fiche
d'un instrument avec ses liens officiels et leur dernière vérification (ADR-014 D7)."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta

from app.domain.catalogue_filter import (
    CatalogueFacets,
    CatalogueFilter,
    InstrumentPage,
    facets_of,
    page_of,
)
from app.domain.instrument import AssetClass, Instrument, Market
from app.domain.instrument_search import SearchHit, search
from app.domain.session_summary import SessionSummary, summarize_session
from app.domain.trading_session import CalendarDay, MarketStatus
from app.services.catalogue_cache import ActiveCatalogue, CatalogueCache
from app.services.catalogue_repository import CatalogueRepository, IndexList, ReferencePrice
from app.services.errors import InstrumentNotFoundError
from app.services.link_check_repository import LinkCheckRepository
from app.services.link_checker import LinkCheck
from app.services.official_links import NO_OFFICIAL_LINK, OfficialLink, links_for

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
class InstrumentView:
    instrument: Instrument
    market: MarketView
    reference: ReferencePrice
    official_links: list[CheckedLink]
    no_official_link_reason: str | None
    index_lists: list[IndexList]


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
        cache: CatalogueCache | None = None,
    ) -> None:
        self.repository = repository
        self.link_checks = link_checks
        self.cache = cache or CatalogueCache()

    def _active_catalogue(self) -> ActiveCatalogue:
        """Les instruments actifs et les comptes des filtres, relus seulement quand le catalogue
        a changé (ADR-016 D11)."""

        def load() -> ActiveCatalogue:
            instruments = self.repository.list_instruments()
            return ActiveCatalogue(instruments, facets_of(instruments))

        return self.cache.active(self.repository.catalogue_version(), load)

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

    def page_instruments(
        self, catalogue_filter: CatalogueFilter, page: int, size: int
    ) -> tuple[InstrumentPage, CatalogueFacets]:
        """Une page des instruments actifs qui passent les filtres, et les options des filtres
        comptées sur tout le catalogue."""
        active = self._active_catalogue()
        matching = [item for item in active.instruments if catalogue_filter.accepts(item)]
        return page_of(matching, page, size), active.facets

    def whole_catalogue_json(self, serialize: Callable[[list[Instrument]], bytes]) -> bytes:
        """Tous les instruments actifs, en JSON, reconstruits seulement quand le catalogue a
        changé (ADR-016 D11)."""
        return self.cache.whole_json(
            self.repository.catalogue_version(),
            lambda: serialize(self._active_catalogue().instruments),
        )

    def search_instruments(
        self, asset_class: AssetClass | None, query: str | None
    ) -> list[Instrument]:
        """Les instruments d'une classe ; avec un texte, ceux qui y répondent, les mieux trouvés
        d'abord (symbole, nom, ISIN, secteur, fautes de frappe tolérées, ADR-022 D5)."""
        selected = [
            instrument
            for instrument in self._active_catalogue().instruments
            if asset_class is None or instrument.asset_class is asset_class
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
        links = links_for(instrument)
        checks = self.link_checks.find_all(link.url for link in links)
        return InstrumentView(
            instrument,
            describe_market(market, now),
            reference,
            [CheckedLink(link, checks.get(link.url)) for link in links],
            NO_OFFICIAL_LINK.get(instrument.symbol) if not links else None,
            self.repository.index_lists_of(symbol),
        )
