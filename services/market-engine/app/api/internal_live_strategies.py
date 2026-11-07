"""Les stratégies en direct, demandées par core-api (EXT-16, ADR-040 D6)."""

from fastapi import APIRouter

from app.api.dependencies import LiveStrategies
from app.schemas.live_strategies import (
    BacktestStrategyRequest,
    BacktestStrategyResponse,
    DecisionRequest,
    DecisionResponse,
    ReplayRequest,
    ReplayResponse,
)
from app.services.backtest_codec import rules_from_json, rules_to_json
from app.services.live_strategy_service import HeldPosition

router = APIRouter(tags=["Interne"], prefix="/live-strategies")


@router.post(
    "/backtested",
    operation_id="readBacktestedStrategy",
    summary="Les règles d'une stratégie d'un backtest de son propriétaire",
    response_model=BacktestStrategyResponse,
)
def read_backtested(
    request: BacktestStrategyRequest, service: LiveStrategies
) -> BacktestStrategyResponse:
    found = service.strategy_of(request.owner_id, request.backtest_id, request.strategy_key)
    return BacktestStrategyResponse(
        name=found.name,
        symbol=found.symbol,
        currency=found.currency,
        template_id=found.template_id,
        rules=rules_to_json(found.rules),
    )


@router.post(
    "/decisions",
    operation_id="decideLiveStrategy",
    summary="La décision à la dernière clôture connue, et si la place est ouverte",
    response_model=DecisionResponse,
)
def decide(request: DecisionRequest, service: LiveStrategies) -> DecisionResponse:
    held = HeldPosition(request.quantity, request.entry_price, request.has_entered, request.cash)
    answer = service.decide(request.symbol, rules_from_json(request.rules), held)
    return DecisionResponse(
        close_day=answer.close_day,
        close_price=answer.close_price,
        action=answer.action,
        reason=answer.reason,
        quantity=answer.quantity,
        is_session_open=answer.is_session_open,
    )


@router.post(
    "/replays",
    operation_id="replayLiveStrategy",
    summary="Le backtest de la même période, pour mesurer l'écart à la marche réelle",
    response_model=ReplayResponse,
)
def replay(request: ReplayRequest, service: LiveStrategies) -> ReplayResponse:
    answer = service.replay(
        request.symbol, rules_from_json(request.rules), request.first_day, request.capital
    )
    if answer is None:
        return ReplayResponse(has_session=False)
    return ReplayResponse(
        has_session=True,
        last_day=answer.last_day,
        last_close=answer.last_close,
        final_value=answer.final_value,
        total_return=answer.total_return,
        trade_count=answer.trade_count,
    )
