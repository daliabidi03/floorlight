"""Routes des paramètres du modèle d'exécution (TRD-02, ADM-06) : fourchette, frais, impact.

Réservées à la permission `simulation_settings:manage` (administrateur, ADR-005 §4) ; chaque
changement est inscrit au journal d'audit et vaut pour les exécutions suivantes.
"""

from typing import Any

from fastapi import APIRouter, Depends, status

from app.api.dependencies import Clock, ExecutionParametersManager
from app.api.problems import VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.executions import (
    ExecutionAssetClass,
    ExecutionModelResponse,
    ExecutionParametersResponse,
    ExecutionParametersUpdate,
    to_parameters_response,
)
from app.services.audit_outbox import Author
from app.services.execution_parameters_service import ExecutionParametersChange
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, ProblemDetail, require_permission
from floorlight_execution_model import MODEL_VERSION, AssetClass
from floorlight_observability import current_correlation_id

PERMISSION = "simulation_settings:manage"

router = APIRouter(
    prefix=f"{API_PREFIX}/execution-parameters",
    tags=["Paramètres de simulation"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)

CHANGE_RESPONSES: dict[int | str, dict[str, Any]] = {
    **VALIDATION_RESPONSES,
    status.HTTP_409_CONFLICT: {
        "model": ProblemDetail,
        "description": "Les paramètres ont changé depuis leur lecture",
    },
}


@router.get(
    "",
    operation_id="getExecutionParameters",
    summary="Paramètres du modèle d'exécution, par classe d'actif",
    response_model=ExecutionModelResponse,
)
def get_execution_parameters(manager: ExecutionParametersManager) -> ExecutionModelResponse:
    return ExecutionModelResponse(
        model_version=MODEL_VERSION,
        asset_classes=[to_parameters_response(view) for view in manager.current()],
    )


@router.put(
    "/{asset_class}",
    operation_id="updateExecutionParameters",
    summary="Régler les coûts d'exécution d'une classe d'actif (audité)",
    response_model=ExecutionParametersResponse,
    responses=CHANGE_RESPONSES,
)
def update_execution_parameters(
    asset_class: ExecutionAssetClass,
    update: ExecutionParametersUpdate,
    manager: ExecutionParametersManager,
    user: CurrentUser,
    clock: Clock,
) -> ExecutionParametersResponse:
    change = ExecutionParametersChange(update.to_parameters(), update.version)
    author = Author(user, current_correlation_id(), clock())
    return to_parameters_response(manager.update(AssetClass(asset_class.value), change, author))
