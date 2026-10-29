"""Schémas de la performance d'un portefeuille, demandée par core-api (UI-05, ADR-012 D19).

Les états de fin de journée arrivent en texte décimal (montants, CLAUDE.md §9) ; la courbe et les
rendements repartent en nombres, que core-api arrondit avant de les afficher.
"""

from datetime import date
from decimal import Decimal
from typing import Annotated

from pydantic import Field

from app.domain.engine_settings import MarketMode
from app.domain.portfolio_performance import DayState, Period, PeriodReturn, ValuePoint
from app.schemas.candles import DataSourceResponse, to_source_response
from app.schemas.catalogue import CamelModel
from app.services.performance_service import PerformanceReport, PerformanceRequest

MAX_DAYS = 2_000
MAX_HOLDINGS = 200

Amount = Annotated[Decimal, Field(ge=0, max_digits=24, decimal_places=10)]


class HeldQuantityRequest(CamelModel):
    symbol: str = Field(examples=["AAPL"])
    quantity: Annotated[Decimal, Field(gt=0, max_digits=24, decimal_places=10)]


class DayStateRequest(CamelModel):
    day: date
    cash: Amount = Field(description="Liquidités en fin de journée, devise du portefeuille")
    holdings: list[HeldQuantityRequest] = Field(max_length=MAX_HOLDINGS)


class PerformanceRequestBody(CamelModel):
    reference_currency: str = Field(pattern=r"^[A-Z]{3}$", examples=["USD"])
    opening_value: Amount = Field(
        description="Valeur à l'ouverture ou à la dernière réinitialisation : le capital initial,"
        " avant tout ordre ; départ des périodes plus longues que le portefeuille (F-PRF-02)",
        examples=["100000"],
    )
    states: list[DayStateRequest] = Field(
        min_length=1,
        max_length=MAX_DAYS,
        description="États de fin de journée, depuis l'ouverture ou la dernière réinitialisation",
    )

    def to_request(self) -> PerformanceRequest:
        return PerformanceRequest(
            reference_currency=self.reference_currency,
            opening_value=float(self.opening_value),
            states=[
                DayState(
                    day=state.day,
                    cash=float(state.cash),
                    quantities={held.symbol: float(held.quantity) for held in state.holdings},
                )
                for state in self.states
            ],
        )


class ValuePointResponse(CamelModel):
    day: date
    value: float


class PeriodReturnResponse(CamelModel):
    period: Period
    start_day: date
    start_value: float
    end_value: float
    simple_return: float = Field(description="Valeur de fin / valeur de début - 1 (F-PRF-02)")
    is_since_start: bool = Field(description="La période dépasse l'âge du portefeuille")


class BenchmarkResponse(CamelModel):
    symbol: str
    name: str
    is_closest_available: bool


class PerformanceResponse(CamelModel):
    reference_currency: str
    points: list[ValuePointResponse]
    benchmark: BenchmarkResponse
    benchmark_points: list[ValuePointResponse] = Field(
        description="L'indice ramené à la valeur du portefeuille au premier jour (F-PRF-03)"
    )
    returns: list[PeriodReturnResponse]
    benchmark_returns: list[PeriodReturnResponse]
    market_mode: MarketMode
    sources: list[DataSourceResponse]
    has_synthetic_history: bool


def _point(point: ValuePoint) -> ValuePointResponse:
    return ValuePointResponse(day=point.day, value=point.value)


def _period(result: PeriodReturn) -> PeriodReturnResponse:
    return PeriodReturnResponse(
        period=result.period,
        start_day=result.start.day,
        start_value=result.start.value,
        end_value=result.end.value,
        simple_return=result.simple_return,
        is_since_start=result.is_since_start,
    )


def to_performance_response(report: PerformanceReport) -> PerformanceResponse:
    return PerformanceResponse(
        reference_currency=report.reference_currency,
        points=[_point(point) for point in report.points],
        benchmark=BenchmarkResponse(
            symbol=report.benchmark.symbol,
            name=report.benchmark.name,
            is_closest_available=report.benchmark.is_closest_available,
        ),
        benchmark_points=[_point(point) for point in report.benchmark_points],
        returns=[_period(result) for result in report.returns],
        benchmark_returns=[_period(result) for result in report.benchmark_returns],
        market_mode=report.market_mode,
        sources=[to_source_response(source) for source in report.sources],
        has_synthetic_history=report.has_synthetic_history,
    )
