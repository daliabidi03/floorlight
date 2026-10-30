"""Historique réel lu par le générateur de clients de démonstration de core-api (ADR-017)."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import Field

from app.domain.instrument import AssetClass
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.real_history_service import RealDailyHistory, RealHistory


class RealDayResponse(CamelModel):
    day: date
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int = Field(description="Volume échangé (0 : non disponible, ex. devises)")
    source: str = Field(
        description="Code de la source (voir `sources`)", examples=["YAHOO_FINANCE"]
    )
    opens_at: datetime = Field(description="Première ouverture de la séance (UTC)")
    closes_at: datetime = Field(description="Dernière clôture de la séance (UTC), pause comprise")


class RealInstrumentHistoryResponse(CamelModel):
    symbol: str = Field(examples=["KO"])
    asset_class: AssetClass
    market_code: str
    currency: str
    days: list[RealDayResponse] = Field(description="De la plus ancienne à la plus récente")


class RealHistoryResponse(CamelModel):
    instruments: list[RealInstrumentHistoryResponse]
    sources: list[DataSourceResponse]


def _to_instrument(item: RealDailyHistory) -> RealInstrumentHistoryResponse:
    return RealInstrumentHistoryResponse(
        symbol=item.instrument.symbol,
        asset_class=item.instrument.asset_class,
        market_code=item.instrument.market_code,
        currency=item.instrument.currency,
        days=[
            RealDayResponse(
                day=session.candle.open_time.date(),
                open=session.candle.open,
                high=session.candle.high,
                low=session.candle.low,
                close=session.candle.close,
                volume=session.candle.volume,
                source=session.source,
                opens_at=session.opens_at,
                closes_at=session.closes_at,
            )
            for session in item.sessions
        ],
    )


def to_real_history_response(history: RealHistory) -> RealHistoryResponse:
    return RealHistoryResponse(
        instruments=[_to_instrument(item) for item in history.instruments],
        sources=[to_source_response(source) for source in history.sources],
    )
