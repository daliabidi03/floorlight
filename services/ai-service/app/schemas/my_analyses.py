"""Schéma de `GET /my-analyses` : mes analyses du service IA, en une lecture (ADR-094)."""

from pydantic import Field

from app.schemas.asset_scores import AssetAnalysisResponse
from app.schemas.jobs import JobResponse
from app.schemas.portfolio_recommendations import RecommendationSummaryResponse
from app.schemas.trading_agent import AgentRunSummaryResponse
from app.schemas.trend import CamelModel, PredictionAnalysisResponse

WITHOUT_AI = "null sans la permission d'utiliser l'IA (ai:use)"


class MyAiAnalysesResponse(CamelModel):
    prediction_analyses: list[PredictionAnalysisResponse] | None = Field(
        description=f"Mes prédictions gardées, comme `GET /prediction-analyses` ; {WITHOUT_AI}"
    )
    agent_runs: list[AgentRunSummaryResponse] | None = Field(
        description=f"Mes entraînements de l'agent, comme `GET /agent-runs` ; {WITHOUT_AI}"
    )
    recommendations: list[RecommendationSummaryResponse] | None = Field(
        description=(
            f"Mes recommandations, comme `GET /portfolio-recommendations/mine` ; {WITHOUT_AI}"
        )
    )
    asset_analyses: list[AssetAnalysisResponse] | None = Field(
        description=f"Mes analyses d'actifs gardées, comme `GET /asset-analyses` ; {WITHOUT_AI}"
    )
    jobs: list[JobResponse] = Field(description="Mes calculs longs, comme `GET /jobs`")
