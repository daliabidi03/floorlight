"""Route du guide du backtest (EXT-77), pour qui lance des stratégies (`strategy:run`)."""

from fastapi import APIRouter, Depends

from app.core.config import API_PREFIX
from app.schemas.backtest_guide import BacktestGuideResponse, to_backtest_guide
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Stratégies"],
    dependencies=[Depends(require_permission("strategy:run"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/backtest-guide",
    operation_id="getBacktestGuide",
    summary="Comment un résultat de backtest est obtenu : l'outil de chaque étape, chaque mesure",
    response_model=BacktestGuideResponse,
)
def get_backtest_guide() -> BacktestGuideResponse:
    return to_backtest_guide()
