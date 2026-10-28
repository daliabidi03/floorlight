"""Route de la fiche fondamentale d'un instrument (ANA-02)."""

from fastapi import APIRouter, Depends

from app.api.catalogue import SymbolPath
from app.api.dependencies import Fundamentals
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.fundamentals import FundamentalsResponse, to_fundamentals_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Analyse fondamentale"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/instruments/{symbol}/fundamentals",
    operation_id="getFundamentals",
    summary="Fiche fondamentale : comptes et ratios d'une action, macroéconomie d'une paire",
    response_model=FundamentalsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_fundamentals(symbol: SymbolPath, fundamentals: Fundamentals) -> FundamentalsResponse:
    return to_fundamentals_response(fundamentals.sheet(symbol))
