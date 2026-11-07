"""Simulation d'une exécution pour core-api (TRD-02, ADR-002 D7) : calcul pur, sans état.

core-api envoie l'ordre (ou ce qui en reste) et le dernier prix qu'il connaît ; le moteur y ajoute
ce qu'il est seul à savoir — caractéristiques de l'instrument, volatilité et volume quotidien
moyen, séance ouverte ou non, paramètres de la classe d'actif — puis applique le modèle unique.
"""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from app.domain.instrument import AssetClass as CatalogueAssetClass
from app.domain.instrument import Instrument
from app.services.catalogue_repository import CatalogueRepository
from app.services.errors import InstrumentNotFoundError, RuleViolationError
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.simulation_repository import SimulationRepository
from floorlight_execution_model import (
    AssetClass,
    ExecutionOutcome,
    ExecutionParameters,
    MarketSnapshot,
    OrderSide,
    OrderToExecute,
    OrderType,
    simulate_execution,
)

VOLATILITY_KEY = "volatility"
DAILY_VOLUME_KEY = "averageDailyVolume"


@dataclass(frozen=True, slots=True)
class ExecutionRequest:
    symbol: str
    side: OrderSide
    order_type: OrderType
    quantity: Decimal
    limit_price: Decimal | None
    stop_price: Decimal | None
    is_stop_triggered: bool
    price: Decimal


@dataclass(frozen=True, slots=True)
class ExecutionContext:
    """L'instrument, les paramètres de sa classe d'actif (et leur version), sa volatilité et son
    volume quotidien moyen (ceux de sa classe s'il n'a pas les siens)."""

    instrument: Instrument
    parameters: ExecutionParameters
    parameters_version: int
    annual_volatility: Decimal
    average_daily_volume: Decimal


@dataclass(frozen=True, slots=True)
class SimulatedExecution:
    """Résultat et tout ce qui a servi à le calculer, pour le tracer avec l'exécution."""

    outcome: ExecutionOutcome
    market: MarketSnapshot
    parameters: ExecutionParameters
    parameters_version: int
    session_closes_at: datetime


class ExecutionService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        simulation: SimulationRepository,
        parameters: ExecutionParametersService,
    ) -> None:
        self.catalogue = catalogue
        self.simulation = simulation
        self.parameters = parameters

    def context_of(self, symbol: str) -> ExecutionContext:
        """Ce que le modèle sait d'un instrument négociable : le même pour un ordre du trading
        manuel et pour un backtest (ADR-002 D7)."""
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None or not instrument.is_active:
            raise InstrumentNotFoundError(symbol)
        if instrument.asset_class is CatalogueAssetClass.INDEX:
            raise RuleViolationError(
                "INSTRUMENT_NOT_TRADABLE",
                f"{instrument.name} est un indice : il se suit, il ne s'achète pas.",
            )
        view = self.parameters.of(AssetClass(instrument.asset_class.value))
        model = self.simulation.model_parameters().get(instrument.symbol)
        values = model.values if model is not None else {}
        return ExecutionContext(
            instrument=instrument,
            parameters=view.parameters,
            parameters_version=view.version,
            annual_volatility=_positive_or(
                values.get(VOLATILITY_KEY), view.parameters.default_annual_volatility
            ),
            average_daily_volume=_positive_or(
                values.get(DAILY_VOLUME_KEY), view.parameters.default_daily_volume
            ),
        )

    def is_session_open(
        self, symbol: str, market_time: datetime, is_schedule_enforced: bool
    ) -> bool:
        """La règle des ordres manuels : une stratégie en direct n'a pas d'horaires à elle."""
        instrument = self.context_of(symbol).instrument
        market = next(
            market
            for market in self.catalogue.list_markets()
            if market.code == instrument.market_code
        )
        return not is_schedule_enforced or market.schedule.is_open_at(market_time)

    def simulate(
        self,
        request: ExecutionRequest,
        now: datetime,
        market_time: datetime,
        is_schedule_enforced: bool,
    ) -> SimulatedExecution:
        """`market_time` : heure des prix (virtuelle en Rejeu) ; `now` : heure réelle, qui fixe
        la clôture où expire un ordre « jour »."""
        context = self.context_of(request.symbol)
        instrument = context.instrument
        market = next(
            market
            for market in self.catalogue.list_markets()
            if market.code == instrument.market_code
        )
        snapshot = MarketSnapshot(
            price=request.price,
            tick_size=instrument.tick_size,
            lot_size=instrument.lot_size,
            annual_volatility=context.annual_volatility,
            average_daily_volume=context.average_daily_volume,
            is_session_open=not is_schedule_enforced or market.schedule.is_open_at(market_time),
        )
        try:
            order = OrderToExecute(
                side=request.side,
                order_type=request.order_type,
                quantity=request.quantity,
                limit_price=request.limit_price,
                stop_price=request.stop_price,
                is_stop_triggered=request.is_stop_triggered,
            )
        except ValueError as problem:
            raise RuleViolationError("INVALID_ORDER", str(problem)) from problem
        return SimulatedExecution(
            outcome=simulate_execution(order, snapshot, context.parameters),
            market=snapshot,
            parameters=context.parameters,
            parameters_version=context.parameters_version,
            session_closes_at=market.schedule.current_or_next_close(now),
        )


def _positive_or(value: object, default: Decimal) -> Decimal:
    """La valeur de l'instrument si elle existe et est positive, sinon celle de sa classe."""
    if isinstance(value, int | float) and value > 0:
        return Decimal(str(value))
    return default
