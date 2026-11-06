"""Contrats du score des actifs (IA-PRD-04) et de ses versions (ADM-07).

Les rendements et volatilités sont des fractions (0,18 = 18 %) ; une note va de 0 à 100.
"""

import math
from datetime import date, datetime
from uuid import UUID

from pydantic import Field

from app.domain.asset_score_model import AssetScoreVersion
from app.ml.trend_explanations import LocalExplanation
from app.schemas.market_signals import MarketSignalsResponse, source_response
from app.schemas.trend import (
    DISCLAIMER,
    FEATURE_UNITS,
    SYMBOL_PATTERN,
    CamelModel,
    DataSourceResponse,
    FeatureContributionResponse,
    FeatureImportanceResponse,
    LimeWeightResponse,
    importance_response,
    label_of,
)
from app.services.asset_analysis_service import AssetAnalysis, AssetAnalysisKind
from app.services.asset_score_service import AssetScore

METHOD = "SHAP exact sur les arbres (TreeExplainer), sur le modèle commun appris sur le panier"


class AssetScoreMeasuresResponse(CamelModel):
    risk_error: float = Field(description="Erreur absolue moyenne sur la volatilité annualisée")
    risk_baseline_error: float = Field(description="Même mesure : la volatilité d'aujourd'hui dure")
    risk_beats_baseline: bool
    return_error: float = Field(description="Erreur absolue moyenne sur le rendement à 20 séances")
    return_baseline_error: float = Field(description="Même mesure : la référence prévoit zéro")
    return_beats_baseline: bool
    direction_accuracy: float
    predictions: int


class AssetScoreModelResponse(CamelModel):
    id: UUID
    version: int
    is_active: bool
    scores: AssetScoreMeasuresResponse
    risk_importance: list[FeatureImportanceResponse]
    return_importance: list[FeatureImportanceResponse]
    symbols: list[str] = Field(description="Les instruments du panier appris")
    data_sources: list[DataSourceResponse]
    has_synthetic_days: bool
    first_day: date
    last_day: date
    first_test_day: date
    last_test_day: date
    seed: int
    mlflow_run_id: str
    trained_at: datetime


class ScoreExplanationResponse(CamelModel):
    output_label: str
    base_value: float
    prediction: float
    contributions: list[FeatureContributionResponse]
    global_importance: list[FeatureImportanceResponse]
    lime_weights: list[LimeWeightResponse] = Field(
        default=[],
        description="Complément LIME ; vide pour une version ou une analyse plus ancienne",
    )
    sentence: str


class AssetScoreResponse(CamelModel):
    symbol: str
    last_day: date
    horizon_sessions: int = Field(examples=[20])
    risk_score: int = Field(ge=0, le=100, description="100 : parmi les plus risqués du panier")
    performance_score: int = Field(ge=0, le=100, description="100 : parmi les meilleurs attendus")
    expected_volatility: float = Field(description="Volatilité annualisée attendue")
    current_volatility: float = Field(description="Volatilité annualisée d'aujourd'hui (référence)")
    expected_change: float = Field(description="Variation attendue sur l'horizon")
    lower_change: float
    upper_change: float
    interval_level: float
    risk_explanation: ScoreExplanationResponse
    performance_explanation: ScoreExplanationResponse
    method: str
    is_in_basket: bool = Field(description="L'instrument fait partie du panier d'apprentissage")
    model: AssetScoreModelResponse
    has_synthetic_days: bool
    computed_at: datetime
    disclaimer: str


class AssetScoreForecastResponse(CamelModel):
    symbol: str
    score: AssetScoreResponse | None = Field(
        description="Rien sans version active ni assez de séances : aucune note n'est inventée"
    )


class AssetAnalysisRequest(CamelModel):
    symbol: str = Field(pattern=SYMBOL_PATTERN, examples=["KO"])
    kind: AssetAnalysisKind


class AssetAnalysisResponse(CamelModel):
    id: UUID
    symbol: str
    kind: AssetAnalysisKind
    created_at: datetime
    market_signals: MarketSignalsResponse | None
    asset_score: AssetScoreResponse | None


def to_asset_analysis_response(analysis: AssetAnalysis) -> AssetAnalysisResponse:
    is_score = analysis.kind == "ASSET_SCORE"
    return AssetAnalysisResponse(
        id=analysis.id,
        symbol=analysis.symbol,
        kind=analysis.kind,
        created_at=analysis.created_at,
        market_signals=(
            None if is_score else MarketSignalsResponse.model_validate(analysis.content)
        ),
        asset_score=AssetScoreResponse.model_validate(analysis.content) if is_score else None,
    )


def to_asset_model_response(model: AssetScoreVersion) -> AssetScoreModelResponse:
    scores = model.scores
    return AssetScoreModelResponse(
        id=model.id,
        version=model.version,
        is_active=model.is_active,
        scores=AssetScoreMeasuresResponse(
            risk_error=scores.risk_error,
            risk_baseline_error=scores.risk_baseline_error,
            risk_beats_baseline=scores.risk_error < scores.risk_baseline_error,
            return_error=scores.return_error,
            return_baseline_error=scores.return_baseline_error,
            return_beats_baseline=scores.return_error < scores.return_baseline_error,
            direction_accuracy=scores.direction_accuracy,
            predictions=scores.predictions,
        ),
        risk_importance=importance_response(model.risk_importance),
        return_importance=importance_response(model.return_importance),
        symbols=model.symbols,
        data_sources=[source_response(source) for source in model.data_sources],
        has_synthetic_days=model.has_synthetic_days,
        first_day=model.first_day,
        last_day=model.last_day,
        first_test_day=model.first_test_day,
        last_test_day=model.last_test_day,
        seed=model.seed,
        mlflow_run_id=model.mlflow_run_id,
        trained_at=model.trained_at,
    )


def _explanation(
    explanation: LocalExplanation,
    output_label: str,
    sentence: str,
    importance: dict[str, float],
) -> ScoreExplanationResponse:
    contributions = sorted(
        explanation.contributions, key=lambda item: abs(item.contribution), reverse=True
    )
    return ScoreExplanationResponse(
        output_label=output_label,
        base_value=explanation.base_value,
        prediction=explanation.prediction,
        contributions=[
            FeatureContributionResponse(
                feature=item.feature,
                label=label_of(item.feature),
                value=item.value,
                unit=FEATURE_UNITS[item.feature],
                contribution=item.contribution,
            )
            for item in contributions
        ],
        global_importance=importance_response(importance),
        lime_weights=[
            LimeWeightResponse(feature=name, label=label_of(name), weight=weight)
            for name, weight in sorted(
                explanation.lime_weights.items(), key=lambda item: abs(item[1]), reverse=True
            )
        ],
        sentence=sentence,
    )


def to_asset_score_response(score: AssetScore) -> AssetScoreResponse:
    return AssetScoreResponse(
        symbol=score.symbol,
        last_day=date.fromisoformat(score.last_day),
        horizon_sessions=score.horizon_sessions,
        risk_score=score.risk_score,
        performance_score=score.performance_score,
        expected_volatility=score.expected_volatility,
        current_volatility=score.current_volatility,
        expected_change=math.expm1(score.expected_return),
        lower_change=math.expm1(score.lower_return),
        upper_change=math.expm1(score.upper_return),
        interval_level=score.interval_level,
        risk_explanation=_explanation(
            score.risk_explanation,
            "Volatilité annualisée attendue",
            score.risk_sentence,
            score.model.risk_importance,
        ),
        performance_explanation=_explanation(
            score.performance_explanation,
            f"Rendement logarithmique attendu sur {score.horizon_sessions} séances",
            score.performance_sentence,
            score.model.return_importance,
        ),
        method=METHOD,
        is_in_basket=score.is_in_basket,
        model=to_asset_model_response(score.model),
        has_synthetic_days=score.has_synthetic_days,
        computed_at=score.computed_at,
        disclaimer=DISCLAIMER,
    )
