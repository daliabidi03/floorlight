"""Routes des calculs longs de risk-lab (ADR-002 D8) : relire un job, demander son annulation.

Seul le propriétaire d'un job le voit ; pour tout autre, il n'existe pas (404).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Path

from app.api.dependencies import Jobs
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from floorlight_auth import CurrentUser

router = APIRouter(prefix=API_PREFIX, tags=["Calculs longs"])

JobPath = Annotated[UUID, Path(alias="jobId")]


@router.get(
    "/jobs/{jobId}",
    operation_id="getRiskLabJob",
    summary="Où en est un de mes calculs",
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_job(job_id: JobPath, user: CurrentUser, jobs: Jobs) -> JobResponse:
    return to_job_response(jobs.job_of(user.user_id, job_id))


@router.post(
    "/jobs/{jobId}/cancel",
    operation_id="cancelRiskLabJob",
    summary="Annuler un de mes calculs (tout de suite s'il attend, à l'étape suivante s'il tourne)",
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def cancel_job(job_id: JobPath, user: CurrentUser, jobs: Jobs) -> JobResponse:
    return to_job_response(jobs.cancel(user.user_id, job_id))


@router.get(
    "/jobs",
    operation_id="listMyRiskLabJobs",
    summary="Mes derniers calculs, du plus récent au plus ancien, avec leur statut",
    response_model=list[JobResponse],
)
def list_my_jobs(user: CurrentUser, jobs: Jobs) -> list[JobResponse]:
    return [to_job_response(job) for job in jobs.jobs_of(user.user_id)]
