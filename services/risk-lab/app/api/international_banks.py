"""Les banques du stress test européen, stressables, et la comparaison à l'EBA (EXT-172, EXT-173),
réservées à la permission `stress_test:run`."""

from statistics import median

from fastapi import APIRouter, Depends

from app.core.config import API_PREFIX
from app.domain.eba_banks import CLOSE_GAP_POINTS, comparison_answer, spearman
from app.schemas.banks import BankSummaryResponse, to_bank_summary
from app.schemas.international_banks import (
    SupervisoryComparisonResponse,
    SupervisorySourceResponse,
    to_comparison_row,
    to_recalibration,
)
from app.services.bank_catalogue import load_catalogue
from app.services.eba_catalogue import supervisory_comparisons, supervisory_recalibration
from floorlight_auth import PERMISSION_RESPONSES, require_permission

SOURCES = [
    SupervisorySourceResponse(
        name="Autorité bancaire européenne, exercice de transparence 2025 (bilans de fin 2024)",
        url="https://www.eba.europa.eu/assets/TE2025/Full_database/883401/tr_oth.csv",
        licence="Reproduction autorisée avec mention de la source",
    ),
    SupervisorySourceResponse(
        name="Autorité bancaire européenne, transparence 2025 : crédit par catégorie et dette "
        "souveraine par pays émetteur (fin 2024), pour le recalage",
        url="https://www.eba.europa.eu/assets/TE2025/Full_database/883401/tr_sov.csv",
        licence="Reproduction autorisée avec mention de la source",
    ),
    SupervisorySourceResponse(
        name="ESRB, scénario macrofinancier du stress test européen 2025 (20/01/2025)",
        url="https://www.esrb.europa.eu/mppa/stress/shared/pdf/"
        "esrb.stress_test250120.macrofinancialscenario~1071d75da3.en.xlsx",
        licence="Usage libre, ESRB cité, transformation signalée : écarts au scénario de base",
    ),
    SupervisorySourceResponse(
        name="Autorité bancaire européenne, résultats du stress test 2025 (01/08/2025)",
        url="https://eba.europa.eu/eu-wide-stress-test-2025",
        licence="Reproduction autorisée avec mention de la source",
    ),
]

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Banques internationales"],
    dependencies=[Depends(require_permission("stress_test:run"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/international-banks",
    operation_id="listInternationalBanks",
    summary="Les banques du stress test européen, stressables par notre chaîne (EXT-172)",
    response_model=list[BankSummaryResponse],
)
def list_international_banks() -> list[BankSummaryResponse]:
    catalogue = load_catalogue()
    return [to_bank_summary(bank, catalogue) for bank in catalogue.international]


@router.get(
    "/supervisory-comparisons",
    operation_id="getSupervisoryComparison",
    summary="Notre baisse de CET1 et celle de l'EBA, banque par banque, au même scénario",
    response_model=SupervisoryComparisonResponse,
)
def get_supervisory_comparison() -> SupervisoryComparisonResponse:
    comparisons = list(supervisory_comparisons())
    recalibration = supervisory_recalibration()
    eba = [item.eba_depletion for item in comparisons]
    ours = [item.our_depletion for item in comparisons]
    return SupervisoryComparisonResponse(
        answer=comparison_answer(comparisons),
        close_count=sum(abs(item.gap) <= CLOSE_GAP_POINTS for item in comparisons),
        rank_correlation=round(spearman(eba, ours), 2),
        median_eba_depletion=round(median(eba), 2) if eba else 0.0,
        median_our_depletion=round(median(ours), 2) if ours else 0.0,
        sources=SOURCES,
        banks=[
            to_comparison_row(item, recalibration.out_of_fold.get(item.lei)) for item in comparisons
        ],
        recalibration=to_recalibration(recalibration),
    )
