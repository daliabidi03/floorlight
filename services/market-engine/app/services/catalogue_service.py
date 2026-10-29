"""Cas d'usage du catalogue : places de cotation avec leur état, recherche d'instruments, fiche
d'un instrument avec ses liens officiels et leur dernière vérification (ADR-014 D7)."""

from dataclasses import dataclass
from datetime import datetime, timedelta

from app.domain.instrument import AssetClass, Instrument, Market, matches_query
from app.domain.session_summary import SessionSummary, summarize_session
from app.domain.trading_session import CalendarDay, MarketStatus
from app.services.catalogue_repository import CatalogueRepository, ReferencePrice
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


def describe_market(market: Market, now: datetime) -> MarketView:
    """État de la place maintenant, et les jours hors de l'ordinaire à venir (date locale)."""
    today = now.astimezone(market.schedule.timezone).date()
    upcoming = market.schedule.calendar_days_between(today, today + UPCOMING_CALENDAR_WINDOW)
    return MarketView(market, market.schedule.status_at(now), upcoming)


class CatalogueService:
    def __init__(self, repository: CatalogueRepository, link_checks: LinkCheckRepository) -> None:
        self.repository = repository
        self.link_checks = link_checks

    def describe_markets(self, now: datetime) -> list[MarketView]:
        return [describe_market(market, now) for market in self.repository.list_markets()]

    def summarize_session(self, at: datetime, is_schedule_enforced: bool) -> SessionSummary:
        """Places ouvertes et instruments négociables à l'heure des marchés `at`."""
        return summarize_session(
            self.repository.list_markets(),
            self.repository.list_instruments(),
            at,
            is_schedule_enforced,
        )

    def search_instruments(
        self, asset_class: AssetClass | None, query: str | None
    ) -> list[Instrument]:
        instruments = self.repository.list_instruments(asset_class)
        if query is None or not query.strip():
            return instruments
        return [instrument for instrument in instruments if matches_query(instrument, query)]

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
        )
