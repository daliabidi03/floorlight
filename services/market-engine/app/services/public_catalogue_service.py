"""Le catalogue vu par un visiteur (ADR-029 D2, D3) : les mêmes instruments, les mêmes fiches,
mais aucun cours de fournisseur tiers. Une seule règle décide de ce qui est affichable
(`is_publicly_displayable`, ADR-022 D1) ; ce service l'applique à la liste, à la fiche et aux
bougies.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Protocol

from app.domain.candles import Timeframe
from app.domain.catalogue_filter import CatalogueFacets, CatalogueFilter, InstrumentPage
from app.domain.market_overview import is_publicly_displayable
from app.domain.quote import Quote
from app.services.candle_service import CandleService, ChartCandles
from app.services.catalogue_service import CatalogueService, InstrumentView
from app.services.errors import QuoteReservedError


class LatestQuoteReader(Protocol):
    def latest(self, symbol: str) -> Quote | None: ...


class NoDayChanges:
    """Aucun sens de variation pour un visiteur : il dévoilerait celui d'un cours réservé."""

    def day_changes(self, symbols: Sequence[str]) -> dict[str, Decimal]:
        return {}


@dataclass(frozen=True, slots=True)
class PublicPage:
    page: InstrumentPage
    facets: CatalogueFacets
    # La dernière cotation de chaque instrument affichable de la page ; absente si réservée
    quotes: Mapping[str, Quote | None]
    displayable: frozenset[str]


@dataclass(frozen=True, slots=True)
class PublicInstrument:
    view: InstrumentView
    quote: Quote | None
    is_displayable: bool


class PublicCatalogueService:
    def __init__(
        self, catalogue: CatalogueService, quotes: LatestQuoteReader, candles: CandleService
    ) -> None:
        self.catalogue = catalogue
        self.quotes = quotes
        self.candles = candles

    def page(
        self,
        catalogue_filter: CatalogueFilter,
        at: datetime,
        is_schedule_enforced: bool,
        page: int,
        size: int,
    ) -> PublicPage:
        live = self.catalogue.live_state(at, is_schedule_enforced, NoDayChanges())
        found, facets = self.catalogue.page_instruments(catalogue_filter, live, page, size)
        displayable = frozenset(
            instrument.symbol for instrument in found.items if is_publicly_displayable(instrument)
        )
        quotes = {
            instrument.symbol: self.quotes.latest(instrument.symbol)
            if instrument.symbol in displayable
            else None
            for instrument in found.items
        }
        return PublicPage(found, facets, quotes, displayable)

    def instrument(self, symbol: str, now: datetime) -> PublicInstrument:
        view = self.catalogue.get_instrument(symbol, now)
        is_displayable = is_publicly_displayable(view.instrument)
        quote = self.quotes.latest(symbol) if is_displayable else None
        return PublicInstrument(view, quote, is_displayable)

    def chart(self, symbol: str, timeframe: Timeframe, limit: int, now: datetime) -> ChartCandles:
        """Les bougies d'un instrument affichable ; un cours réservé est refusé (403)."""
        view = self.catalogue.get_instrument(symbol, now)
        if not is_publicly_displayable(view.instrument):
            raise QuoteReservedError(symbol)
        return self.candles.chart(symbol, timeframe, limit)
