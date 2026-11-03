"""Routes de la prédiction de tendance (IA-PRD-01, XAI-INT, XAI-VIS) et de « Mes analyses » (UI-09).

Réservées à la permission `ai:use` (trader, analyste, administrateur). Chaque prédiction vient avec
son intervalle, la version du modèle, son explication et l'avertissement pédagogique.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, status

from app.api.dependencies import PredictionAnalyses, TrendPredictions
from app.api.problems import NOT_FOUND_RESPONSES, UNAVAILABLE_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.trend import (
    SYMBOL_PATTERN,
    PredictionAnalysisRequest,
    PredictionAnalysisResponse,
    TrendForecastResponse,
    to_analysis_response,
    to_prediction_response,
)
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

PERMISSION = "ai:use"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Prédiction de tendance"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/predictions/{symbol}",
    operation_id="getTrendPrediction",
    summary="La tendance prévue d'un instrument sur 5 séances, son intervalle et son explication ; "
    "rien si aucun modèle n'est encore entraîné pour lui",
    response_model=TrendForecastResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def get_trend_prediction(
    symbol: Annotated[str, Path(pattern=SYMBOL_PATTERN, description="Symbole, ex. KO")],
    predictions: TrendPredictions,
) -> TrendForecastResponse:
    prediction = predictions.predict_if_trained(symbol)
    return TrendForecastResponse(
        symbol=symbol, prediction=None if prediction is None else to_prediction_response(prediction)
    )


@router.post(
    "/prediction-analyses",
    operation_id="keepTrendPrediction",
    summary="Garder la prédiction affichée dans « Mes analyses »",
    status_code=status.HTTP_201_CREATED,
    response_model=PredictionAnalysisResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def keep_trend_prediction(
    body: PredictionAnalysisRequest,
    user: CurrentUser,
    predictions: TrendPredictions,
    analyses: PredictionAnalyses,
) -> PredictionAnalysisResponse:
    prediction = predictions.predict(body.symbol)
    shown = to_prediction_response(prediction).model_dump(mode="json")
    analysis = analyses.keep(user.user_id, prediction.symbol, prediction.model.id, shown)
    return to_analysis_response(analysis)


@router.get(
    "/prediction-analyses",
    operation_id="listTrendPredictionAnalyses",
    summary="Mes prédictions gardées, de la plus récente à la plus ancienne",
    response_model=list[PredictionAnalysisResponse],
)
def list_prediction_analyses(
    user: CurrentUser, analyses: PredictionAnalyses
) -> list[PredictionAnalysisResponse]:
    return [to_analysis_response(analysis) for analysis in analyses.of_owner(user.user_id)]


@router.get(
    "/prediction-analyses/{analysisId}",
    operation_id="getTrendPredictionAnalysis",
    summary="Une de mes prédictions gardées, telle qu'elle était affichée",
    response_model=PredictionAnalysisResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_prediction_analysis(
    analysis_id: Annotated[UUID, Path(alias="analysisId")],
    user: CurrentUser,
    analyses: PredictionAnalyses,
) -> PredictionAnalysisResponse:
    return to_analysis_response(analyses.find(user.user_id, analysis_id))
