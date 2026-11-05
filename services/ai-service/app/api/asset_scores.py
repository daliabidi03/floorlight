"""Routes du score des actifs (IA-PRD-04) et de ses versions (ADM-07).

La note se lit avec `ai:use`, comme la prédiction ; les versions et l'entraînement demandent
`ai_model:manage`. L'entraînement est un calcul long : `202 Accepted` et son job (ADR-002 D8).
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response, status

from app.api.dependencies import AssetScoreAdmin, AssetScores, AssetScoreTraining, Clock
from app.api.problems import NOT_FOUND_RESPONSES, UNAVAILABLE_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.asset_scores import (
    AssetScoreForecastResponse,
    AssetScoreModelResponse,
    to_asset_model_response,
    to_asset_score_response,
)
from app.schemas.jobs import JobResponse, to_job_response
from app.schemas.trend import SYMBOL_PATTERN
from floorlight_audit import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

scores_router = APIRouter(
    prefix=API_PREFIX,
    tags=["Score des actifs"],
    dependencies=[Depends(require_permission("ai:use"))],
    responses=PERMISSION_RESPONSES,
)
models_router = APIRouter(
    prefix=API_PREFIX,
    tags=["Modèles IA"],
    dependencies=[Depends(require_permission("ai_model:manage"))],
    responses=PERMISSION_RESPONSES,
)


@scores_router.get(
    "/asset-scores/{symbol}",
    operation_id="getAssetScore",
    summary="Les notes de risque et de performance attendue d'un instrument, expliquées ; "
    "rien sans version active ni assez de séances",
    response_model=AssetScoreForecastResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def get_asset_score(
    symbol: Annotated[str, Path(pattern=SYMBOL_PATTERN, description="Symbole, ex. KO")],
    scores: AssetScores,
) -> AssetScoreForecastResponse:
    score = scores.score_if_trained(symbol)
    return AssetScoreForecastResponse(
        symbol=symbol, score=None if score is None else to_asset_score_response(score)
    )


@models_router.get(
    "/asset-score-models",
    operation_id="listAssetScoreModels",
    summary="Toutes les versions du score des actifs, de la plus récente à la plus ancienne",
    response_model=list[AssetScoreModelResponse],
)
def list_asset_score_models(admin: AssetScoreAdmin) -> list[AssetScoreModelResponse]:
    return [to_asset_model_response(model) for model in admin.list_versions()]


@models_router.post(
    "/asset-score-models/trainings",
    operation_id="startAssetScoreTraining",
    summary="Entraîner une nouvelle version sur le panier (calcul long : suivi par son job)",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=JobResponse,
)
def start_asset_score_training(
    user: CurrentUser, training: AssetScoreTraining, response: Response
) -> JobResponse:
    job = training.enqueue(user)
    response.headers["Location"] = f"{API_PREFIX}/jobs/{job.id}"
    return to_job_response(job)


@models_router.post(
    "/asset-score-models/{modelId}/activate",
    operation_id="activateAssetScoreModel",
    summary="Faire de cette version celle qui note les instruments (action auditée)",
    response_model=AssetScoreModelResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def activate_asset_score_model(
    model_id: Annotated[UUID, Path(alias="modelId")],
    user: CurrentUser,
    admin: AssetScoreAdmin,
    clock: Clock,
) -> AssetScoreModelResponse:
    author = Author(user, current_correlation_id(), clock())
    return to_asset_model_response(admin.activate(author, model_id))
