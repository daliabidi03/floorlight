"""Rapport de risque d'un portefeuille, demandé par core-api (RSK-02, UI-08, ADR-012 D13)."""

from fastapi import APIRouter

from app.api.dependencies import RiskReporter
from app.schemas.risk import RiskReportRequest, RiskReportResponse, to_risk_response

router = APIRouter(tags=["Interne"])


@router.post(
    "/risk/report",
    operation_id="reportRisk",
    summary="Indicateurs de risque d'une composition de portefeuille (calcul pur)",
    response_model=RiskReportResponse,
)
def report_risk(request: RiskReportRequest, reporter: RiskReporter) -> RiskReportResponse:
    return to_risk_response(reporter.report(request.to_request()))
