"""Route des signaux de marché (IA-PRD-03) : régime, anomalies, repères du graphique.

Réservée à la permission `ai:use`, comme la prédiction de tendance. Tout instrument du catalogue a
ses signaux : ils se calculent à la demande sur son historique.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.dependencies import MarketSignalsAnalysis
from app.api.problems import NOT_FOUND_RESPONSES, UNAVAILABLE_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.market_signals import MarketSignalsResponse, to_market_signals_response
from app.schemas.trend import SYMBOL_PATTERN
from floorlight_auth import PERMISSION_RESPONSES, require_permission

PERMISSION = "ai:use"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Signaux de marché"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/market-signals/{symbol}",
    operation_id="getMarketSignals",
    summary="Le régime de marché d'un instrument et ses séances anormales, expliquées",
    response_model=MarketSignalsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def get_market_signals(
    symbol: Annotated[str, Path(pattern=SYMBOL_PATTERN, description="Symbole, ex. KO")],
    analysis: MarketSignalsAnalysis,
) -> MarketSignalsResponse:
    return to_market_signals_response(analysis.signals(symbol))
