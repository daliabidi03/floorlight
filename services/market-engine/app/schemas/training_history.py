"""Clôtures quotidiennes lues par ai-service pour entraîner ses modèles (ADR-028 D3)."""

from datetime import date
from decimal import Decimal

from pydantic import Field

from app.domain.instrument import AssetClass
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.candle_service import TrainingHistory


class TrainingDayResponse(CamelModel):
    day: date
    close: Decimal
    volume: int = Field(description="Volume échangé (0 : non disponible, ex. devises)")
    source: str = Field(
        description="Code de la source de la journée (voir `sources`) : réelle ou synthétique",
        examples=["YAHOO_FINANCE"],
    )
    is_observed: bool = Field(
        description="Journée de marché observée (jeu de données, fournisseur) ; faux si elle vient "
        "d'un modèle (synthétique, simulée, rejouée, calculée)"
    )


class TrainingHistoryResponse(CamelModel):
    symbol: str = Field(examples=["KO"])
    asset_class: AssetClass
    currency: str
    days: list[TrainingDayResponse] = Field(description="De la plus ancienne à la plus récente")
    sources: list[DataSourceResponse]


# Natures de source dont les journées sont observées sur un marché (et non produites par un modèle)
OBSERVED_KINDS = frozenset({"DATASET", "PROVIDER"})


def to_training_history_response(history: TrainingHistory) -> TrainingHistoryResponse:
    instrument, chart = history.instrument, history.chart
    observed = {source.code for source in chart.sources if source.kind in OBSERVED_KINDS}
    return TrainingHistoryResponse(
        symbol=instrument.symbol,
        asset_class=instrument.asset_class,
        currency=instrument.currency,
        days=[
            TrainingDayResponse(
                day=item.candle.open_time.date(),
                close=item.candle.close,
                volume=item.candle.volume,
                source=item.source,
                is_observed=item.source in observed,
            )
            for item in chart.candles
        ],
        sources=[to_source_response(source) for source in chart.sources],
    )
