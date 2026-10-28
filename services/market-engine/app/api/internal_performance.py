"""Performance d'un portefeuille dans le temps, demandée par core-api (UI-05, ADR-012 D19)."""

from fastapi import APIRouter

from app.api.dependencies import PerformanceReporter
from app.schemas.performance import (
    PerformanceRequestBody,
    PerformanceResponse,
    to_performance_response,
)

router = APIRouter(tags=["Interne"])


@router.post(
    "/performance",
    operation_id="reportPerformance",
    summary="Courbe de valeur, rendements par période et indice de référence (calcul pur)",
    response_model=PerformanceResponse,
)
def report_performance(
    request: PerformanceRequestBody, reporter: PerformanceReporter
) -> PerformanceResponse:
    return to_performance_response(reporter.report(request.to_request()))
