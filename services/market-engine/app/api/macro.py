"""Route des indicateurs macroéconomiques (UI-06) : taux directeurs, inflation, chômage, PIB."""

from fastapi import APIRouter, Depends

from app.api.dependencies import Macro
from app.core.config import API_PREFIX
from app.schemas.macro import MacroIndicatorsResponse, to_macro_indicators_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Macroéconomie"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/macro-indicators",
    operation_id="getMacroIndicators",
    summary="Derniers chiffres macroéconomiques des zones des devises, avec leurs sources",
    response_model=MacroIndicatorsResponse,
)
def get_macro_indicators(macro: Macro) -> MacroIndicatorsResponse:
    return to_macro_indicators_response(macro.overview())
