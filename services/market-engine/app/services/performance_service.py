"""Performance d'un portefeuille dans le temps, demandée par core-api (UI-05, ADR-012 D19).

core-api rejoue le journal du portefeuille en états de fin de journée (liquidités, quantités) ;
ce service les valorise aux clôtures historiques converties, et y compare l'indice de référence.
"""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import date, datetime

from app.domain.engine_settings import MarketMode
from app.domain.instrument import Instrument
from app.domain.portfolio_history import Closes
from app.domain.portfolio_performance import (
    DayState,
    Period,
    PeriodReturn,
    PriceInReference,
    ValuePoint,
    last_known,
    period_return,
    rebased,
    value_curve,
)
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource
from app.services.errors import InstrumentNotFoundError
from app.services.risk_history import RiskHistoryLoader
from app.services.risk_service import SYNTHETIC_SOURCE, Benchmark, benchmark_for
from app.services.simulation_repository import SimulationRepository


@dataclass(frozen=True, slots=True)
class PerformanceRequest:
    reference_currency: str
    # Capital avant tout ordre, à l'ouverture ou à la réinitialisation (F-PRF-02)
    opening_value: float
    states: list[DayState]


@dataclass(frozen=True, slots=True)
class PerformanceReport:
    reference_currency: str
    points: list[ValuePoint]
    benchmark: Benchmark
    benchmark_points: list[ValuePoint]
    returns: list[PeriodReturn]
    benchmark_returns: list[PeriodReturn]
    market_mode: MarketMode
    sources: list[DataSource] = field(default_factory=list)
    has_synthetic_history: bool = False


class PerformanceService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        histories: RiskHistoryLoader,
        simulation: SimulationRepository,
        market_time: Callable[[], datetime],
    ) -> None:
        self.catalogue = catalogue
        self.histories = histories
        self.simulation = simulation
        self.market_time = market_time

    def report(self, request: PerformanceRequest) -> PerformanceReport:
        today = self.market_time().date()
        benchmark = benchmark_for(request.reference_currency, self.catalogue)
        self._preload(request, benchmark)
        points = value_curve(request.states, today, self._prices_in(request.reference_currency))
        benchmark_points = rebased(points, self.histories.closes_of(benchmark.symbol))
        sources = self.histories.sources()
        return PerformanceReport(
            reference_currency=request.reference_currency,
            points=points,
            benchmark=benchmark,
            benchmark_points=benchmark_points,
            returns=_returns(points, request.opening_value),
            benchmark_returns=_returns(benchmark_points, None),
            market_mode=self.simulation.engine_settings().mode,
            sources=sources,
            has_synthetic_history=any(source.code == SYNTHETIC_SOURCE for source in sources),
        )

    def _preload(self, request: PerformanceRequest, benchmark: Benchmark) -> None:
        """Lit ensemble les clôtures des positions, de leurs taux de change et de l'indice."""
        symbols = sorted({symbol for state in request.states for symbol in state.quantities})
        currencies = {self._instrument(symbol).currency for symbol in symbols}
        self.histories.preload(
            [
                *symbols,
                benchmark.symbol,
                *(
                    pair
                    for currency in currencies
                    for pair in self.histories.exchange_symbols(
                        currency, request.reference_currency
                    )
                ),
            ]
        )

    def _instrument(self, symbol: str) -> Instrument:
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None:
            raise InstrumentNotFoundError(symbol)
        return instrument

    def _prices_in(self, reference_currency: str) -> PriceInReference:
        """Prix d'une unité, converti au taux du même jour (F-PRF-01)."""
        rates: dict[str, Closes | None] = {}

        def price(symbol: str, day: date) -> float | None:
            if symbol not in rates:
                rates[symbol] = self.histories.exchange_rates(
                    self._instrument(symbol).currency, reference_currency
                )
            close = last_known(self.histories.closes_of(symbol), day)
            series = rates[symbol]
            if close is None:
                return None
            if series is None:
                return close
            rate = last_known(series, day)
            return None if rate is None else close * rate

        return price


def _returns(points: list[ValuePoint], opening_value: float | None) -> list[PeriodReturn]:
    found = (period_return(points, period, opening_value) for period in Period)
    return [result for result in found if result is not None]
