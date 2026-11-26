"""Schéma de `GET /instruments/{symbol}/candles` : bougies d'un graphique et leurs sources."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import Field

from app.domain.candles import Timeframe
from app.schemas.catalogue import CamelModel
from app.services.candle_service import ChartCandles
from app.services.data_source_repository import DataSource


class CandleResponse(CamelModel):
    time: datetime = Field(
        description="Début de la bougie (UTC) ; une bougie D1 est datée de sa journée"
    )
    open: Decimal
    high: Decimal
    low: Decimal
    close: Decimal
    volume: int = Field(description="Volume échangé (0 : non disponible, ex. devises)")
    source: str = Field(description="Code de la source (voir `sources`)", examples=["SIMULATED"])


class DataSourceResponse(CamelModel):
    code: str = Field(examples=["US_TREASURY"])
    name: str
    url: str | None
    licence: str = Field(description="Conditions d'utilisation, citées à l'écran")
    retrieved_at: datetime | None = Field(description="Date de récupération des données")
    last_session: date | None = Field(
        default=None,
        description="Sous le graphique d'un instrument : dernière séance de ces données (EXT-242)",
    )


class CandlesResponse(CamelModel):
    symbol: str = Field(examples=["KO"])
    timeframe: Timeframe
    candles: list[CandleResponse] = Field(description="De la plus ancienne à la plus récente")
    sources: list[DataSourceResponse] = Field(description="Sources des bougies affichées")


def to_candles_response(chart: ChartCandles) -> CandlesResponse:
    return CandlesResponse(
        symbol=chart.symbol,
        timeframe=chart.timeframe,
        candles=[
            CandleResponse(
                time=item.candle.open_time,
                open=item.candle.open,
                high=item.candle.high,
                low=item.candle.low,
                close=item.candle.close,
                volume=item.candle.volume,
                source=item.source,
            )
            for item in chart.candles
        ],
        sources=[to_source_response(source) for source in chart.sources],
    )


def to_source_response(source: DataSource) -> DataSourceResponse:
    return DataSourceResponse(
        code=source.code,
        name=source.name,
        url=source.url,
        licence=source.licence,
        retrieved_at=source.retrieved_at,
        last_session=source.last_session,
    )
