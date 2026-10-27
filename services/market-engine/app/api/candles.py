"""Route des bougies d'un instrument (UI-07, ANA-03) : de 1 minute à 1 mois."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.catalogue import SymbolPath
from app.api.dependencies import Candles
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.candles import Timeframe
from app.schemas.candles import CandlesResponse, to_candles_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Graphiques"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)

DEFAULT_CANDLES = 500
MAX_CANDLES = 2_000


@router.get(
    "/instruments/{symbol}/candles",
    operation_id="getCandles",
    summary="Bougies d'un instrument : historique et direct (ou rejeu), avec leurs sources",
    response_model=CandlesResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_candles(
    symbol: SymbolPath,
    candles: Candles,
    timeframe: Annotated[Timeframe, Query(description="Unité de temps")] = Timeframe.D1,
    limit: Annotated[
        int, Query(ge=1, le=MAX_CANDLES, description="Nombre de bougies")
    ] = DEFAULT_CANDLES,
) -> CandlesResponse:
    return to_candles_response(candles.chart(symbol, timeframe, limit))
