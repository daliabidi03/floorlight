"""Simulation d'une exécution, appelée par core-api à chaque passage d'un ordre (ADR-002 D7)."""

from fastapi import APIRouter

from app.api.dependencies import Clock, ExecutionSimulator, MarketClock, MarketStatus
from app.schemas.executions import (
    ExecutionSimulationRequest,
    ExecutionSimulationResponse,
    to_simulation_response,
)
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
    result = simulator.simulate(
        ExecutionRequest(
            symbol=request.symbol,
            side=request.side,
            order_type=request.order_type,
            quantity=request.quantity,
            limit_price=request.limit_price,
            stop_price=request.stop_price,
            is_stop_triggered=request.is_stop_triggered,
            price=request.price,
        ),
        now=clock(),
        market_time=market_clock(),
        is_schedule_enforced=status.current(clock()).is_session_schedule_enforced,
    )
    return to_simulation_response(result)
