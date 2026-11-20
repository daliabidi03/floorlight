"""Le panel de banques (ST-BNK-01), réservé à la permission `stress_test:run`."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.problems import NOT_FOUND_RESPONSES
from app.core.config import API_PREFIX
from app.domain.stress_assumptions import stress_assumptions
from app.schemas.banks import (
    BankDetailResponse,
    BankSummaryResponse,
    IslamicComparableResponse,
    StressAssumptionsResponse,
    UntestedBankResponse,
    to_bank_detail,
    to_bank_summary,
    to_islamic_comparable,
    to_stress_assumptions,
    to_untested_bank,
)
from app.services.bank_catalogue import load_catalogue
from app.services.errors import NotFoundError
from app.services.islamic_comparables import islamic_comparables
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
    "/untested-banks",
    operation_id="listUntestedBanks",
    summary="Les banques cotées que le simulateur ne stresse pas, chacune avec sa raison",
    response_model=list[UntestedBankResponse],
)
def list_untested_banks() -> list[UntestedBankResponse]:
    return [to_untested_bank(bank) for bank in load_catalogue().untested]


@router.get(
    "/islamic-comparables",
    operation_id="listIslamicComparables",
    summary="Les banques islamiques comparables : Tunisie et Golfe, chaque chiffre avec sa page",
    response_model=list[IslamicComparableResponse],
)
def list_islamic_comparables() -> list[IslamicComparableResponse]:
    return [to_islamic_comparable(item) for item in islamic_comparables()]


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
