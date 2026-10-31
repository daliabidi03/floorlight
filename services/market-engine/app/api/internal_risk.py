"""Rapport de risque d'un portefeuille, demandé par core-api (RSK-02, UI-08, ADR-012 D13)."""

from fastapi import APIRouter

from app.api.dependencies import RiskReporter
from app.schemas.risk import (
    RiskBatchRequest,
    RiskBatchResponse,
    RiskCompareRequest,
    RiskCompareResponse,
    RiskReportRequest,
    RiskReportResponse,
    to_risk_response,
)

router = APIRouter(tags=["Interne"])


@router.post(
    "/risk/report",
    operation_id="reportRisk",
    summary="Indicateurs de risque d'une composition de portefeuille (calcul pur)",
    response_model=RiskReportResponse,
)
def report_risk(request: RiskReportRequest, reporter: RiskReporter) -> RiskReportResponse:
    return to_risk_response(reporter.report(request.to_request()))


@router.post(
    "/risk/compare",
    operation_id="compareRisk",
    summary="Indicateurs de risque avant et après un ordre envisagé (calcul pur)",
    response_model=RiskCompareResponse,
)
def compare_risk(request: RiskCompareRequest, reporter: RiskReporter) -> RiskCompareResponse:
    """Les deux rapports partagent les historiques déjà lus : un seul passage par la base."""
    before, after = request.requests()
    return RiskCompareResponse(
        before=to_risk_response(reporter.report(before)),
        after=to_risk_response(reporter.report(after)),
    )


@router.post(
    "/risk/reports",
    operation_id="reportRiskOfPortfolios",
    summary="Indicateurs de risque de plusieurs portefeuilles en un appel (veille du marché)",
    response_model=RiskBatchResponse,
)
def report_risk_of_portfolios(
    request: RiskBatchRequest, reporter: RiskReporter
) -> RiskBatchResponse:
    """Les historiques de tous les portefeuilles sont lus en une requête (ADR-012 D17)."""
    return RiskBatchResponse(
        reports=[to_risk_response(report) for report in reporter.report_all(request.requests())]
    )
