"""Route de « Pourquoi ce prix bouge ? » (EXT-10)."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.dependencies import PriceMoves
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.price_move import PriceMoveContextResponse, to_context_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Marchés"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/instruments/{symbol}/moves/{day}/context",
    operation_id="getPriceMoveContext",
    summary="Ce qui s'est dit autour d'une séance : actualités et calendrier, sans cause prouvée",
    response_model=PriceMoveContextResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_price_move_context(
    symbol: Annotated[str, Path(max_length=20)], day: date, moves: PriceMoves
) -> PriceMoveContextResponse:
    return to_context_response(moves.context(symbol, day))
