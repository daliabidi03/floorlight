"""Route des indicateurs techniques d'un instrument (ANA-01), calculés côté serveur."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import AfterValidator

from app.api.candles import DEFAULT_CANDLES, MAX_CANDLES
from app.api.catalogue import SymbolPath
from app.api.dependencies import Indicators
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.candles import Timeframe
from app.domain.indicator_specs import parse_spec
from app.schemas.indicators import IndicatorsResponse, to_indicators_response
from app.services.indicator_service import MAX_INDICATORS
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Graphiques"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


def _normalized_spec(text: str) -> str:
    """Écriture vérifiée et normalisée (« sma:20 » → « SMA:20 »), sinon une erreur en français."""
    return parse_spec(text).text


SpecText = Annotated[str, AfterValidator(_normalized_spec)]


@router.get(
    "/instruments/{symbol}/indicators",
    operation_id="getIndicators",
    summary="Indicateurs techniques d'un instrument : SMA, EMA, Bollinger, RSI, MACD, ATR",
    response_model=IndicatorsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_indicators(
    symbol: SymbolPath,
    indicators: Indicators,
    specs: Annotated[
        list[SpecText],
        Query(
            min_length=1,
            max_length=MAX_INDICATORS,
            description="Indicateurs demandés, ex. SMA:20, BOLLINGER:20:2, RSI:14, MACD:12:26:9",
        ),
    ],
    timeframe: Annotated[Timeframe, Query(description="Unité de temps")] = Timeframe.D1,
    limit: Annotated[
        int, Query(ge=1, le=MAX_CANDLES, description="Bougies affichées")
    ] = DEFAULT_CANDLES,
) -> IndicatorsResponse:
    views = indicators.compute(symbol, timeframe, limit, [parse_spec(spec) for spec in specs])
    return to_indicators_response(symbol, timeframe, views)
