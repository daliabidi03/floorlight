"""Routes du filtre de conformité islamique (EXT-05, ADR-040 D9)."""

from fastapi import APIRouter, Depends, status

from app.api.dependencies import Clock, IslamicScreening
from app.api.problems import VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.domain.islamic_screening import ScreeningThresholds
from app.schemas.islamic_screening import (
    ASSUMPTION,
    ScreenedInstrumentResponse,
    ScreeningRequest,
    ScreeningResponse,
    ScreeningThresholdsBody,
)
from app.services.audit_outbox import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

ADMIN_PERMISSION = "simulation_settings:manage"

router = APIRouter(
    prefix=f"{API_PREFIX}/islamic-screening",
    tags=["Marché"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)
admin_router = APIRouter(
    prefix=f"{API_PREFIX}/islamic-screening/thresholds",
    tags=["Paramètres de simulation"],
    dependencies=[Depends(require_permission(ADMIN_PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.post(
    "",
    operation_id="screenInstruments",
    summary="Filtrer des instruments selon les seuils du moment",
    response_model=ScreeningResponse,
    responses=VALIDATION_RESPONSES,
)
def screen_instruments(request: ScreeningRequest, screening: IslamicScreening) -> ScreeningResponse:
    thresholds = screening.thresholds()
    return ScreeningResponse(
        instruments=[
            ScreenedInstrumentResponse(
                symbol=item.symbol,
                name=item.name,
                verdict=item.screening.verdict,
                reason=item.screening.reason,
                debt_share=None
                if item.screening.debt_share is None
                else float(item.screening.debt_share),
                cash_share=None
                if item.screening.cash_share is None
                else float(item.screening.cash_share),
                non_compliant_revenue_share=None
                if item.screening.non_compliant_revenue_share is None
                else float(item.screening.non_compliant_revenue_share),
                fiscal_year=item.fiscal_year,
            )
            for item in screening.screen_all(request.symbols)
        ],
        max_debt_share=thresholds.max_debt_share,
        max_cash_share=thresholds.max_cash_share,
        max_non_compliant_revenue_share=thresholds.max_non_compliant_revenue_share,
        assumption=ASSUMPTION,
    )


@admin_router.get(
    "",
    operation_id="getScreeningThresholds",
    summary="Les seuils du filtre de conformité islamique",
    response_model=ScreeningThresholdsBody,
)
def get_thresholds(screening: IslamicScreening) -> ScreeningThresholdsBody:
    thresholds = screening.thresholds()
    return ScreeningThresholdsBody(
        max_debt_share=thresholds.max_debt_share,
        max_cash_share=thresholds.max_cash_share,
        max_non_compliant_revenue_share=thresholds.max_non_compliant_revenue_share,
    )


@admin_router.put(
    "",
    operation_id="changeScreeningThresholds",
    summary="Régler les seuils (action inscrite au journal d'audit)",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=VALIDATION_RESPONSES,
)
def change_thresholds(
    body: ScreeningThresholdsBody, user: CurrentUser, screening: IslamicScreening, clock: Clock
) -> None:
    screening.change_thresholds(
        ScreeningThresholds(
            body.max_debt_share, body.max_cash_share, body.max_non_compliant_revenue_share
        ),
        Author(user, current_correlation_id(), clock()),
    )
