"""Route du guide « Comment trader ici » (EXT-74), réservée à qui lit les marchés."""

from fastapi import APIRouter, Depends

from app.api.dependencies import ExecutionParametersManager
from app.core.config import API_PREFIX
from app.schemas.trading_guide import TradingGuideResponse, to_trading_guide
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Carnet d'ordres"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/trading-guide",
    operation_id="getTradingGuide",
    summary="Comment trader ici : le chemin d'un ordre, les réponses et les coûts en vigueur",
    response_model=TradingGuideResponse,
)
def get_trading_guide(manager: ExecutionParametersManager) -> TradingGuideResponse:
    return to_trading_guide(manager.current())
