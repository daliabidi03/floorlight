"""Routes des backtests de trading de paires (FOR-04 ; ADR-024 D4).

Réservées à la permission `strategy:run`, comme les backtests d'un instrument (ADR-021). Calcul
long : `POST` répond `202 Accepted` avec le job et l'en-tête `Location` (ADR-002 D8) ; le résultat
ne se lit que par son propriétaire.
"""

from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import DataSources, PairsBacktests
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.backtests import JobResponse, to_job_response
from app.schemas.pairs_backtests import (
    PairsBacktestCreateRequest,
    PairsBacktestResponse,
    PairsBacktestSummaryResponse,
    to_pairs_backtest_response,
    to_pairs_summary_response,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Stratégies avancées"],
    dependencies=[Depends(require_permission("strategy:run"))],
    responses=PERMISSION_RESPONSES,
)

RULES: dict[int | str, dict[str, Any]] = {
    status.HTTP_422_UNPROCESSABLE_CONTENT: {
        "model": ProblemDetail,
        "description": "Indice, même instrument deux fois, devises différentes, seuils "
        "incohérents, période hors bornes",
    },
}


@router.post(
    "/pairs-backtests",
    operation_id="startPairsBacktest",
    summary="Lancer un backtest de trading de paires (calcul long : suivi par son job)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **RULES},
)
def start_pairs_backtest(
    body: PairsBacktestCreateRequest,
    user: CurrentUser,
    pairs_backtests: PairsBacktests,
    response: Response,
) -> JobResponse:
    job = pairs_backtests.start(user.user_id, body.to_request())
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.get(
    "/pairs-backtests",
    operation_id="listPairsBacktests",
    summary="Mes backtests de paires, du plus récent au plus ancien (sans courbes)",
    response_model=list[PairsBacktestSummaryResponse],
)
def list_pairs_backtests(
    user: CurrentUser, pairs_backtests: PairsBacktests
) -> list[PairsBacktestSummaryResponse]:
    return [to_pairs_summary_response(item) for item in pairs_backtests.summaries(user.user_id)]


@router.get(
    "/pairs-backtests/{pairsBacktestId}",
    operation_id="getPairsBacktest",
    summary="Un de mes backtests de paires : modèle, écart réduit, courbes et exécutions",
    response_model=PairsBacktestResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_pairs_backtest(
    backtest_id: Annotated[UUID, Path(alias="pairsBacktestId")],
    user: CurrentUser,
    pairs_backtests: PairsBacktests,
    sources: DataSources,
) -> PairsBacktestResponse:
    backtest = pairs_backtests.backtest(user.user_id, backtest_id)
    return to_pairs_backtest_response(backtest, sources.find_all(backtest.sources))
