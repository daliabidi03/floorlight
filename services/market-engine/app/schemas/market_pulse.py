"""Schéma de `GET /command-center/pulse` : le pouls des marchés du Command Center (EXT-243, B.2)."""

from datetime import date, datetime

from pydantic import Field

from app.domain.engine_settings import MarketMode
from app.domain.market_pulse import (
    PULSE_SESSIONS,
    RegimeDirection,
    RegimeStrength,
    VolatilityLevel,
)
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.schemas.economic_calendar import EconomicEventResponse
from app.schemas.market_overview import OverviewItemResponse, to_item_response
from app.services.market_overview_service import OverviewItem
from app.services.market_pulse_service import MarketPulse


class PulseCloseResponse(CamelModel):
    day: date
    close: float


class PulseIndexResponse(CamelModel):
    item: OverviewItemResponse = Field(
        description="L'indice et sa variation du jour, sans la courbe de la séance"
    )
    closes: list[PulseCloseResponse] = Field(
        description=f"Clôtures des {PULSE_SESSIONS} dernières séances, et celle d'avant"
    )


class BreadthResponse(CamelModel):
    advancing: int
    declining: int
    unchanged: int
    advancing_share: float | None = Field(
        description="Hausses sur hausses et baisses (F-MKT-23) ; aucune si rien n'a bougé"
    )


class RegimeResponse(CamelModel):
    direction: RegimeDirection
    strength: RegimeStrength | None = Field(description="Aucune pour un régime neutre")
    volatility_level: VolatilityLevel | None
    score: int = Field(description="Votes de la largeur et de la tendance, de -2 à +2 (F-MKT-26)")
    advancing_share: float | None
    index_trend: float | None = Field(
        description=f"Tendance moyenne des grands indices sur {PULSE_SESSIONS} séances (F-MKT-25)"
    )
    volatility: float | None
    trend_symbols: list[str] = Field(description="Les indices dont la tendance vote")
    sessions: int


class BenchmarkVolatilityResponse(CamelModel):
    symbol: str
    name: str
    value: float = Field(description="Volatilité réalisée annualisée (F-MKT-24)")
    last_day: date
    sessions: int
    has_synthetic_history: bool = Field(
        description="Clôtures complétées par un historique synthétique"
    )


class MarketPulseResponse(CamelModel):
    measured_at: datetime | None = Field(description="Relevé des mesures du jour")
    market_mode: MarketMode = Field(
        description="Mode du moteur : en Simulé ou en Rejeu, le pouls porte sur des cours simulés"
    )
    regime: RegimeResponse | None = Field(description="Calculé (F-MKT-26) ; aucun sans mesure")
    breadth: BreadthResponse
    benchmark_volatility: BenchmarkVolatilityResponse | None
    instruments_followed: int = Field(description="Instruments actifs du catalogue")
    indices: list[PulseIndexResponse]
    movers: list[OverviewItemResponse] = Field(
        description="Plus forte hausse et plus forte baisse du jour, et leur activité relative"
    )
    agenda: list[EconomicEventResponse] = Field(
        description="Les prochaines publications officielles"
    )
    agenda_sources: list[DataSourceResponse]


def _without_points(item: OverviewItem) -> OverviewItemResponse:
    return to_item_response(item).model_copy(update={"points": []})


def to_market_pulse_response(pulse: MarketPulse) -> MarketPulseResponse:
    regime = pulse.regime
    volatility = pulse.benchmark_volatility
    return MarketPulseResponse(
        measured_at=pulse.measured_at,
        market_mode=pulse.market_mode,
        regime=None
        if regime is None
        else RegimeResponse(
            direction=regime.direction,
            strength=regime.strength,
            volatility_level=regime.volatility_level,
            score=regime.score,
            advancing_share=regime.advancing_share,
            index_trend=regime.index_trend,
            volatility=regime.volatility,
            trend_symbols=pulse.trend_symbols,
            sessions=PULSE_SESSIONS,
        ),
        breadth=BreadthResponse(
            advancing=pulse.breadth.advancing,
            declining=pulse.breadth.declining,
            unchanged=pulse.breadth.unchanged,
            advancing_share=pulse.breadth.advancing_share,
        ),
        benchmark_volatility=None
        if volatility is None
        else BenchmarkVolatilityResponse(
            symbol=volatility.symbol,
            name=volatility.name,
            value=volatility.value,
            last_day=volatility.last_day,
            sessions=PULSE_SESSIONS,
            has_synthetic_history=volatility.has_synthetic_history,
        ),
        instruments_followed=pulse.instruments_followed,
        indices=[
            PulseIndexResponse(
                item=_without_points(index.day),
                closes=[PulseCloseResponse(day=day, close=close) for day, close in index.closes],
            )
            for index in pulse.indices
        ],
        movers=[_without_points(item) for item in pulse.movers],
        agenda=[
            EconomicEventResponse(
                source=event.source,
                zone=event.zone,
                category=event.category,
                title=event.title,
                day=event.day,
                starts_at=event.starts_at,
                is_tentative=event.is_tentative,
            )
            for event in pulse.agenda
        ],
        agenda_sources=[to_source_response(source) for source in pulse.agenda_sources],
    )
