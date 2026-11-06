"""Routes « Données IA » (ADM-04, ADR-028 D14), réservées à la permission `ai_data:manage`."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path

from app.api.dependencies import AiData, Clock
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.ai_datasets import AiDatasetResponse, DatasetUsageRequest, to_dataset_response
from floorlight_audit import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

PERMISSION = "ai_data:manage"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Données IA"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/datasets",
    operation_id="listAiDatasets",
    summary="Les données des modèles d'IA : source, licence, version, contenu, usages",
    response_model=list[AiDatasetResponse],
)
def list_ai_datasets(data: AiData) -> list[AiDatasetResponse]:
    return [to_dataset_response(dataset) for dataset in data.datasets()]


@router.put(
    "/datasets/{code}/usage",
    operation_id="setAiDatasetUsage",
    summary="Écarter un jeu des prochains entraînements, ou le reprendre (action auditée)",
    response_model=AiDatasetResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def set_ai_dataset_usage(
    code: Annotated[str, Path()],
    request: DatasetUsageRequest,
    user: CurrentUser,
    data: AiData,
    clock: Clock,
) -> AiDatasetResponse:
    author = Author(user, current_correlation_id(), clock())
    return to_dataset_response(data.set_usage(author, code, request.is_used, request.reason))
