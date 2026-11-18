"""Route `GET /api/v1/market/opening` : la barre du haut en une lecture (NFR-01, ADR-094).

Chaque écran de l'application montre le mode des données et les places ouvertes : les deux
lectures séparées (`/status`, `/markets`) sont rendues ensemble, telles quelles. Elles restent
lisibles seules, pour les relectures périodiques.
"""

from fastapi import APIRouter, Depends

from app.api.dependencies import Catalogue, Clock, MarketClock, MarketStatus
from app.core.config import API_PREFIX
from app.schemas.catalogue import to_market_response
from app.schemas.market_opening import MarketOpeningResponse
from app.schemas.market_status import to_market_status_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["État du marché"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/opening",
    operation_id="getMarketOpening",
    summary="Mode des données, état du fil des prix et places de cotation, en une lecture",
    response_model=MarketOpeningResponse,
)
def get_market_opening(
    status: MarketStatus, catalogue: Catalogue, clock: Clock, market_clock: MarketClock
) -> MarketOpeningResponse:
    return MarketOpeningResponse(
        status=to_market_status_response(status.current(clock())),
        markets=[to_market_response(view) for view in catalogue.describe_markets(market_clock())],
    )
