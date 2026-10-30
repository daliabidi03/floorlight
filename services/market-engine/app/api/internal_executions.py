"""Simulation d'une exécution, appelée par core-api à chaque passage d'un ordre (ADR-002 D7)."""

from fastapi import APIRouter

from app.api.dependencies import Clock, ExecutionSimulator, MarketClock, MarketStatus
from app.schemas.executions import (
    ExecutionSimulationRequest,
    ExecutionSimulationResponse,
    to_simulation_response,
)
from app.services.errors import RuleViolationError
from app.services.execution_service import ExecutionRequest

router = APIRouter(tags=["Interne"])


@router.post(
    "/executions/simulate",
    operation_id="simulateExecution",
    summary="Exécuter un ordre face au marché, sans rien enregistrer (calcul pur)",
    response_model=ExecutionSimulationResponse,
)
def simulate_execution(
    request: ExecutionSimulationRequest,
    simulator: ExecutionSimulator,
    status: MarketStatus,
    market_clock: MarketClock,
    clock: Clock,
) -> ExecutionSimulationResponse:
    order = ExecutionRequest(
        symbol=request.symbol,
        side=request.side,
        order_type=request.order_type,
        quantity=request.quantity,
        limit_price=request.limit_price,
        stop_price=request.stop_price,
        is_stop_triggered=request.is_stop_triggered,
        price=request.price,
    )
    if request.at is not None:
        # Un ordre rejoué (ADR-017) : jugé à son instant, avec les vrais horaires de sa place
        if request.at > clock():
            raise RuleViolationError(
                "EXECUTION_IN_FUTURE", "Un ordre rejoué ne peut pas être daté dans le futur."
            )
        result = simulator.simulate(
            order, now=request.at, market_time=request.at, is_schedule_enforced=True
        )
        return to_simulation_response(result)
    result = simulator.simulate(
        order,
        now=clock(),
        market_time=market_clock(),
        is_schedule_enforced=status.current(clock()).is_session_schedule_enforced,
    )
    return to_simulation_response(result)
