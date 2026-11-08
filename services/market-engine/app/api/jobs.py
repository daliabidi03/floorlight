"""Routes des calculs longs du service (ADR-002 D8) : relire un job, demander son annulation.

Seul le propriétaire d'un job le voit ; pour tout autre, il n'existe pas (404).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Path

from app.api.dependencies import Backtests
from app.api.problems import NOT_FOUND_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.backtests import JobResponse, to_job_response
from floorlight_auth import CurrentUser

router = APIRouter(prefix=API_PREFIX, tags=["Calculs longs"])

JobPath = Annotated[UUID, Path(alias="jobId")]


@router.get(
    "/jobs/{jobId}",
    operation_id="getMarketJob",
    summary="Où en est un de mes calculs",
    response_model=JobResponse,
    responses=NOT_FOUND_RESPONSES,
)
def get_job(job_id: JobPath, user: CurrentUser, backtests: Backtests) -> JobResponse:
    return to_job_response(backtests.job_of(user.user_id, job_id))


@router.post(
    "/jobs/{jobId}/cancel",
    operation_id="cancelMarketJob",
    summary="Annuler un de mes calculs (tout de suite s'il attend, à l'étape suivante s'il tourne)",
    response_model=JobResponse,
    responses=NOT_FOUND_RESPONSES,
)
def cancel_job(job_id: JobPath, user: CurrentUser, backtests: Backtests) -> JobResponse:
    return to_job_response(backtests.cancel(user.user_id, job_id))


@router.get(
    "/jobs",
    operation_id="listMyMarketJobs",
    summary="Mes derniers calculs, du plus récent au plus ancien, avec leur statut",
    response_model=list[JobResponse],
)
def list_my_jobs(user: CurrentUser, backtests: Backtests) -> list[JobResponse]:
    return [to_job_response(job) for job in backtests.jobs_of(user.user_id)]
