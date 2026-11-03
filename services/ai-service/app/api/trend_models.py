"""Routes « Modèles IA » (ADM-07) : les versions entraînées, l'entraînement, l'activation.

Réservées à la permission `ai_model:manage` (administrateur). L'entraînement est un calcul long :
`POST` répond `202 Accepted` avec le job et l'en-tête `Location` (ADR-002 D8).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import Clock, TrendModelAdmin, TrendTraining
from app.api.problems import NOT_FOUND_RESPONSES, UNAVAILABLE_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.trend import TrainingRequest, TrendModelResponse, to_model_response
from floorlight_audit import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

PERMISSION = "ai_model:manage"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Modèles IA"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/trend-models",
    operation_id="listTrendModels",
    summary="Toutes les versions entraînées, par instrument, de la plus récente à la plus ancienne",
    response_model=list[TrendModelResponse],
)
def list_trend_models(admin: TrendModelAdmin) -> list[TrendModelResponse]:
    return [to_model_response(model) for model in admin.list_versions()]


@router.post(
    "/trend-models/trainings",
    operation_id="startTrendTraining",
    summary="Entraîner une nouvelle version pour un instrument (calcul long : suivi par son job)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def start_trend_training(
    body: TrainingRequest, user: CurrentUser, training: TrendTraining, response: Response
) -> JobResponse:
    job = training.enqueue(user, body.symbol)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@router.post(
    "/trend-models/{modelId}/activate",
    operation_id="activateTrendModel",
    summary="Faire de cette version celle qui prédit pour son instrument (action auditée)",
    response_model=TrendModelResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def activate_trend_model(
    model_id: Annotated[UUID, Path(alias="modelId")],
    user: CurrentUser,
    admin: TrendModelAdmin,
    clock: Clock,
) -> TrendModelResponse:
    author = Author(user, current_correlation_id(), clock())
    return to_model_response(admin.activate(author, model_id))
