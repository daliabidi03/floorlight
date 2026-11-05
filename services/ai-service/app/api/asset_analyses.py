"""Garder et rouvrir les signaux et les notes d'un instrument dans « Mes analyses » (UI-09)."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, status
from pydantic import BaseModel

from app.api.dependencies import AssetAnalyses, AssetScores, MarketSignalsAnalysis
from app.api.problems import NOT_FOUND_RESPONSES, UNAVAILABLE_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.asset_scores import (
    AssetAnalysisRequest,
    AssetAnalysisResponse,
    to_asset_analysis_response,
    to_asset_score_response,
)
from app.schemas.market_signals import to_market_signals_response
from app.services.errors import NotFoundError
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Mes analyses"],
    dependencies=[Depends(require_permission("ai:use"))],
    responses=PERMISSION_RESPONSES,
)


@router.post(
    "/asset-analyses",
    operation_id="keepAssetAnalysis",
    summary="Garder les signaux ou la note affichés dans « Mes analyses »",
    status_code=status.HTTP_201_CREATED,
    response_model=AssetAnalysisResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES, **UNAVAILABLE_RESPONSES},
)
def keep_asset_analysis(
    body: AssetAnalysisRequest,
    user: CurrentUser,
    signals: MarketSignalsAnalysis,
    scores: AssetScores,
    analyses: AssetAnalyses,
) -> AssetAnalysisResponse:
    shown: BaseModel
    if body.kind == "MARKET_SIGNALS":
        shown = to_market_signals_response(signals.signals(body.symbol))
    else:
        score = scores.score_if_trained(body.symbol)
        if score is None:
            raise NotFoundError(
                "NO_ASSET_SCORE", f"Aucune note n'est disponible pour {body.symbol}."
            )
        shown = to_asset_score_response(score)
    kept = analyses.keep(
        user.user_id, body.symbol, body.kind, shown.model_dump(mode="json", by_alias=True)
    )
    return to_asset_analysis_response(kept)


@router.get(
    "/asset-analyses",
    operation_id="listAssetAnalyses",
    summary="Mes signaux et notes gardés, du plus récent au plus ancien",
    response_model=list[AssetAnalysisResponse],
)
def list_asset_analyses(user: CurrentUser, analyses: AssetAnalyses) -> list[AssetAnalysisResponse]:
    return [to_asset_analysis_response(analysis) for analysis in analyses.of_owner(user.user_id)]


@router.get(
    "/asset-analyses/{analysisId}",
    operation_id="getAssetAnalysis",
    summary="Un de mes signaux ou notes gardés, tel qu'il était affiché",
    response_model=AssetAnalysisResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_asset_analysis(
    analysis_id: Annotated[UUID, Path(alias="analysisId")],
    user: CurrentUser,
    analyses: AssetAnalyses,
) -> AssetAnalysisResponse:
    return to_asset_analysis_response(analyses.find(user.user_id, analysis_id))
