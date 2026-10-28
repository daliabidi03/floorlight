"""Cas d'usage du catalogue : places de cotation avec leur état, recherche d'instruments."""

from dataclasses import dataclass
from datetime import datetime, timedelta

from app.domain.instrument import AssetClass, Instrument, Market, matches_query
from app.domain.trading_session import CalendarDay, MarketStatus
from app.services.catalogue_repository import CatalogueRepository, ReferencePrice
from app.services.errors import InstrumentNotFoundError

# Jours fériés et séances écourtées annoncés à l'écran : ceux des 60 prochains jours
UPCOMING_CALENDAR_WINDOW = timedelta(days=60)


@dataclass(frozen=True, slots=True)
class MarketView:
    market: Market
    status: MarketStatus
    upcoming_days: list[CalendarDay]


@dataclass(frozen=True, slots=True)
class InstrumentView:
    instrument: Instrument
    market: MarketView
    reference: ReferencePrice


def describe_market(market: Market, now: datetime) -> MarketView:
    """État de la place maintenant, et les jours hors de l'ordinaire à venir (date locale)."""
    today = now.astimezone(market.schedule.timezone).date()
    upcoming = market.schedule.calendar_days_between(today, today + UPCOMING_CALENDAR_WINDOW)
    return MarketView(market, market.schedule.status_at(now), upcoming)


class CatalogueService:
    def __init__(self, repository: CatalogueRepository) -> None:
        self.repository = repository

    def describe_markets(self, now: datetime) -> list[MarketView]:
        return [describe_market(market, now) for market in self.repository.list_markets()]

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
        return InstrumentView(instrument, describe_market(market, now), reference)
