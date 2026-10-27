"""Cas d'usage du catalogue : places de cotation avec leur état, recherche d'instruments."""

from dataclasses import dataclass
from datetime import datetime

from app.domain.instrument import AssetClass, Instrument, Market, matches_query
from app.domain.trading_session import MarketStatus
from app.services.catalogue_repository import CatalogueRepository
from app.services.errors import InstrumentNotFoundError


@dataclass(frozen=True, slots=True)
class MarketView:
    market: Market
    status: MarketStatus


@dataclass(frozen=True, slots=True)
class InstrumentView:
    instrument: Instrument
    market: MarketView


class CatalogueService:
    def __init__(self, repository: CatalogueRepository) -> None:
        self.repository = repository

    def describe_markets(self, now: datetime) -> list[MarketView]:
        return [
            MarketView(market, market.schedule.status_at(now))
            for market in self.repository.list_markets()
        ]

    def search_instruments(
        self, asset_class: AssetClass | None, query: str | None
    ) -> list[Instrument]:
        instruments = self.repository.list_instruments(asset_class)
        if query is None or not query.strip():
            return instruments
        return [instrument for instrument in instruments if matches_query(instrument, query)]

    def get_instrument(self, symbol: str, now: datetime) -> InstrumentView:
        instrument = self.repository.find_instrument(symbol)
        if instrument is None or not instrument.is_active:
            raise InstrumentNotFoundError(symbol)
        market = next(
            market
            for market in self.repository.list_markets()
            if market.code == instrument.market_code
        )
        return InstrumentView(instrument, MarketView(market, market.schedule.status_at(now)))
