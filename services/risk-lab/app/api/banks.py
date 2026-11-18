"""Le panel de banques (ST-BNK-01), réservé à la permission `stress_test:run`."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.problems import NOT_FOUND_RESPONSES
from app.core.config import API_PREFIX
from app.domain.stress_assumptions import stress_assumptions
from app.schemas.banks import (
    BankDetailResponse,
    BankSummaryResponse,
    StressAssumptionsResponse,
    to_bank_detail,
    to_bank_summary,
    to_stress_assumptions,
)
from app.services.bank_catalogue import load_catalogue
from app.services.errors import NotFoundError
from floorlight_auth import PERMISSION_RESPONSES, require_permission


class BankNotFoundError(NotFoundError):
    def __init__(self, code: str) -> None:
        super().__init__("BANK_NOT_FOUND", f"Banque inconnue : {code}.")


router = APIRouter(
    prefix=API_PREFIX,
    tags=["Banques"],
    dependencies=[Depends(require_permission("stress_test:run"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/stress-assumptions",
    operation_id="listStressAssumptions",
    summary="Les hypothèses du stress test, chacune avec sa source",
    response_model=StressAssumptionsResponse,
)
def list_stress_assumptions() -> StressAssumptionsResponse:
    return to_stress_assumptions(stress_assumptions())


@router.get(
    "/banks",
    operation_id="listBanks",
    summary="Le panel : profils publiés et calculés, banques synthétiques",
    response_model=list[BankSummaryResponse],
)
def list_banks() -> list[BankSummaryResponse]:
    catalogue = load_catalogue()
    return [to_bank_summary(bank, catalogue) for bank in catalogue.banks]


@router.get(
    "/banks/{code}",
    operation_id="getBank",
    summary="Une banque : son bilan, ses hypothèses, ce qui est publié et où",
    response_model=BankDetailResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_bank(code: Annotated[str, Path(max_length=40)]) -> BankDetailResponse:
    catalogue = load_catalogue()
    bank = catalogue.find(code)
    if bank is None:
        raise BankNotFoundError(code)
    return to_bank_detail(bank, catalogue)
