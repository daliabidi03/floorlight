"""Route `GET /api/v1/market/status` : mode du moteur et état du fil des prix (UI-06).

L'interface l'affiche en permanence dans la barre du haut (badge « Simulé », « Rejeu »…).
"""

from fastapi import APIRouter, Depends

from app.api.dependencies import Clock, MarketStatus
from app.core.config import API_PREFIX
from app.schemas.market_status import MarketStatusResponse, to_market_status_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["État du marché"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/status",
    operation_id="getMarketStatus",
    summary="Mode des données et état du fil des prix",
    response_model=MarketStatusResponse,
)
def get_market_status(status: MarketStatus, clock: Clock) -> MarketStatusResponse:
    return to_market_status_response(status.current(clock()))
