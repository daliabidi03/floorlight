"""Simulation d'une exécution pour core-api (TRD-02, ADR-002 D7) : calcul pur, sans état.

core-api envoie l'ordre (ou ce qui en reste) et le dernier prix qu'il connaît ; le moteur y ajoute
ce qu'il est seul à savoir — caractéristiques de l'instrument, volatilité et volume quotidien
moyen, séance ouverte ou non, paramètres de la classe d'actif — puis applique le modèle unique.
"""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from app.domain.instrument import AssetClass as CatalogueAssetClass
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

    def simulate(
        self,
        request: ExecutionRequest,
        now: datetime,
        market_time: datetime,
        is_schedule_enforced: bool,
    ) -> SimulatedExecution:
        """`market_time` : heure des prix (virtuelle en Rejeu) ; `now` : heure réelle, qui fixe
        la clôture où expire un ordre « jour »."""
        instrument = self.catalogue.find_instrument(request.symbol)
        if instrument is None or not instrument.is_active:
            raise InstrumentNotFoundError(request.symbol)
        if instrument.asset_class is CatalogueAssetClass.INDEX:
            raise RuleViolationError(
                "INSTRUMENT_NOT_TRADABLE",
                f"{instrument.name} est un indice : il se suit, il ne s'achète pas.",
            )
        view = self.parameters.of(AssetClass(instrument.asset_class.value))
        model = self.simulation.model_parameters().get(instrument.symbol)
        values = model.values if model is not None else {}
        market = next(
            market
            for market in self.catalogue.list_markets()
            if market.code == instrument.market_code
        )
        snapshot = MarketSnapshot(
            price=request.price,
            tick_size=instrument.tick_size,
            lot_size=instrument.lot_size,
            annual_volatility=_positive_or(
                values.get(VOLATILITY_KEY), view.parameters.default_annual_volatility
            ),
            average_daily_volume=_positive_or(
                values.get(DAILY_VOLUME_KEY), view.parameters.default_daily_volume
            ),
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
            outcome=simulate_execution(order, snapshot, view.parameters),
            market=snapshot,
            parameters=view.parameters,
            parameters_version=view.version,
            session_closes_at=market.schedule.current_or_next_close(now),
        )


def _positive_or(value: object, default: Decimal) -> Decimal:
    """La valeur de l'instrument si elle existe et est positive, sinon celle de sa classe."""
    if isinstance(value, int | float) and value > 0:
        return Decimal(str(value))
    return default
