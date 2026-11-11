"""Le carnet d'ordres d'un instrument (EXT-75) : simulé autour du dernier prix, avec le modèle qui
exécute les ordres (F-TRD-14), la fourchette en direct, la séance et ses dernières minutes.

Le carnet est simulé : les vrais carnets sont payants. Le dernier prix, la séance et les minutes
sont ceux du fil des prix, avec leur source (réel différé ou simulé), dite à l'écran.
"""

from dataclasses import dataclass
from decimal import Decimal
from typing import Protocol

from app.domain.candles import Timeframe
from app.domain.instrument import Instrument
from app.domain.quote import Quote
from app.services.candle_service import CandleService, ChartCandle
from app.services.data_source_repository import DataSource
from app.services.errors import PriceUnavailableError
from app.services.execution_service import ExecutionContext, ExecutionService
from floorlight_execution_model import ImpliedBook, implied_book

# Les dernières minutes de cotation montrées sous le carnet
RECENT_MINUTES = 10


class LatestQuote(Protocol):
    def latest(self, symbol: str) -> Quote | None: ...


@dataclass(frozen=True, slots=True)
class RecentMinute:
    """Une minute de cotation : son dernier prix, l'écart avec la minute d'avant, son volume."""

    candle: ChartCandle
    change: Decimal | None


@dataclass(frozen=True, slots=True)
class OrderBookView:
    instrument: Instrument
    context: ExecutionContext
    quote: Quote
    book: ImpliedBook
    minutes: list[RecentMinute]
    minute_sources: list[DataSource]


class OrderBookService:
    def __init__(
        self, executions: ExecutionService, quotes: LatestQuote, candles: CandleService
    ) -> None:
        self.executions = executions
        self.quotes = quotes
        self.candles = candles

    def book_of(self, symbol: str) -> OrderBookView:
        context = self.executions.context_of(symbol)
        quote = self.quotes.latest(symbol)
        if quote is None:
            raise PriceUnavailableError(symbol)
        instrument = context.instrument
        book = implied_book(
            quote.price,
            context.parameters,
            context.annual_volatility,
            context.average_daily_volume,
            instrument.tick_size,
            instrument.lot_size,
        )
        chart = self.candles.chart(symbol, Timeframe.M1, RECENT_MINUTES + 1)
        return OrderBookView(
            instrument=instrument,
            context=context,
            quote=quote,
            book=book,
            minutes=_recent_minutes(chart.candles),
            minute_sources=chart.sources,
        )


def _recent_minutes(candles: list[ChartCandle]) -> list[RecentMinute]:
    """Les dernières minutes, la plus récente d'abord, chacune comparée à celle d'avant."""
    minutes = [
        RecentMinute(
            candle,
            None if index == 0 else candle.candle.close - candles[index - 1].candle.close,
        )
        for index, candle in enumerate(candles)
    ]
    return list(reversed(minutes[-RECENT_MINUTES:]))
