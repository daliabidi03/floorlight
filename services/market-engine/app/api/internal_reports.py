"""Rédaction des rapports PDF demandés par core-api (EXT-12, ADR-040 D5) : un calcul pur."""

from fastapi import APIRouter, Response

from app.schemas.weekly_report import WeeklyReportBody
from app.services.weekly_report import render_weekly_report

router = APIRouter(tags=["Interne"])


@router.post(
    "/reports/weekly-portfolio",
    operation_id="renderWeeklyReport",
    summary="Le PDF d'un rapport hebdomadaire, à partir de ce que core-api a lu",
    response_class=Response,
    responses={200: {"content": {"application/pdf": {}}}},
)
def render_weekly_portfolio(body: WeeklyReportBody) -> Response:
    return Response(content=render_weekly_report(body), media_type="application/pdf")
