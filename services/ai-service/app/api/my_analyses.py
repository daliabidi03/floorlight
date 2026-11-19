"""Route `GET /api/v1/ai/my-analyses` : mes analyses du service IA en une lecture.

L'écran « Mes analyses » montre toutes les analyses ensemble (UI-09, EXT-30) : les cinq lectures
séparées du service (prédictions, agent, recommandations, analyses d'actifs, calculs longs) sont
rendues ensemble, telles quelles (NFR-01, ADR-094). Chaque partie garde sa permission : sans
`ai:use`, elle vaut null. Elles restent lisibles seules, pour les relectures après un calcul.
"""

from fastapi import APIRouter

from app.api.dependencies import (
    AssetAnalyses,
    Jobs,
    PortfolioRecommendations,
    PredictionAnalyses,
    TradingAgent,
)
from app.core.config import API_PREFIX
from app.schemas.asset_scores import to_asset_analysis_response
from app.schemas.jobs import to_job_response
from app.schemas.my_analyses import MyAiAnalysesResponse
from app.schemas.portfolio_recommendations import to_recommendation_summary
from app.schemas.trading_agent import to_run_summary
from app.schemas.trend import to_analysis_response
from floorlight_auth import CurrentUser

AI_PERMISSION = "ai:use"

router = APIRouter(prefix=API_PREFIX, tags=["Calculs longs"])


@router.get(
    "/my-analyses",
    operation_id="getMyAiAnalyses",
    summary="Mes prédictions, entraînements, recommandations, analyses d'actifs et calculs, "
    "en une lecture",
    response_model=MyAiAnalysesResponse,
)
def get_my_ai_analyses(
    user: CurrentUser,
    predictions: PredictionAnalyses,
    agent: TradingAgent,
    recommendations: PortfolioRecommendations,
    asset_analyses: AssetAnalyses,
    jobs: Jobs,
) -> MyAiAnalysesResponse:
    if not user.has_permission(AI_PERMISSION):
        return MyAiAnalysesResponse(
            prediction_analyses=None,
            agent_runs=None,
            recommendations=None,
            asset_analyses=None,
            jobs=[to_job_response(job) for job in jobs.jobs_of(user.user_id)],
        )
    return MyAiAnalysesResponse(
        prediction_analyses=[
            to_analysis_response(analysis) for analysis in predictions.of_owner(user.user_id)
        ],
        agent_runs=[to_run_summary(content) for content in agent.runs(user)],
        recommendations=[to_recommendation_summary(item) for item in recommendations.of_user(user)],
        asset_analyses=[
            to_asset_analysis_response(analysis)
            for analysis in asset_analyses.of_owner(user.user_id)
        ],
        jobs=[to_job_response(job) for job in jobs.jobs_of(user.user_id)],
    )
