"""Les crises rejouées et leurs fiches (EXT-163, EXT-164, ADR-095 D2) : lues par qui lance un
stress test, et par qui lit les tests publiés (un résultat publié peut rejouer une crise)."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.problems import NOT_FOUND_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.crises import (
    CrisisSheetResponse,
    CrisisSummaryResponse,
    to_crisis_sheet,
    to_crisis_summary,
)
from app.services.crisis_catalogue import crisis_sheet, crisis_sheets
from app.services.errors import NotFoundError
from floorlight_auth import PERMISSION_RESPONSES, require_any_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Stress testing"],
    dependencies=[Depends(require_any_permission("stress_test:run", "stress_results:read"))],
    responses=PERMISSION_RESPONSES,
)

CrisisCode = Annotated[str, Path(pattern=r"^[A-Z0-9_]{2,40}$", description="Ex. TUNISIA_2011")]


class CrisisNotFoundError(NotFoundError):
    def __init__(self, code: str) -> None:
        super().__init__("CRISIS_NOT_FOUND", f"La crise {code} n'existe pas.")


@router.get(
    "/crises",
    operation_id="listCrises",
    summary="Les crises rejouées, de la plus ancienne à la plus récente",
    response_model=list[CrisisSummaryResponse],
)
def list_crises() -> list[CrisisSummaryResponse]:
    sheets = sorted(crisis_sheets(), key=lambda sheet: sheet.first_year)
    return [to_crisis_summary(sheet) for sheet in sheets]


@router.get(
    "/crises/{code}",
    operation_id="getCrisis",
    summary="La fiche d'une crise : récit, causes, effet sur les banques, chiffres, frise, sources",
    response_model=CrisisSheetResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_crisis(code: CrisisCode) -> CrisisSheetResponse:
    sheet = crisis_sheet(code)
    if sheet is None:
        raise CrisisNotFoundError(code)
    return to_crisis_sheet(sheet)
