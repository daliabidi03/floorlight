"""Contrats de la prédiction de tendance (IA-PRD-01), de son explication (XAI-*) et des modèles
(ADM-07). Noms en camelCase ; les rendements sont des fractions (0,012 = +1,2 %)."""

import math
from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from app.domain.explanation_text import FEATURE_LABELS
from app.domain.trend_model import SentimentComparison, TrendModelVersion
from app.ml.trend_models import ARIMA_CODE, LABELS, LSTM, NAIVE, XGBOOST, XGBOOST_SENTIMENT
from app.services.prediction_analysis_repository import PredictionAnalysis
from app.services.trend_prediction_service import TrendPrediction

DISCLAIMER = "Simulation éducative — pas un conseil en investissement."
# Même forme qu'un symbole du catalogue de market-engine (ex. KO, EURUSD, BRK-B)
SYMBOL_PATTERN = r"^[A-Z0-9][A-Z0-9-]{0,19}$"
METHODS = {
    ARIMA_CODE: (
        "Forme fermée de l'ARIMA(1,0,0), exacte : le dernier rendement porte toute la variation ; "
        "LIME en complément"
    ),
    XGBOOST: "SHAP exact sur les arbres (TreeExplainer), LIME en complément",
    XGBOOST_SENTIMENT: "SHAP exact sur les arbres (TreeExplainer), LIME en complément",
    LSTM: "SHAP générique (KernelExplainer) sur le dernier jour, LIME en complément",
}
# En dessous de 0,05 %, la prévision ne dit pas de direction
FLAT_THRESHOLD = 0.0005
FeatureUnit = Literal["PERCENT", "RATE", "INDEX", "MULTIPLE", "SCORE"]
Direction = Literal["UP", "DOWN", "FLAT"]
# Comment lire la valeur d'une variable : une variation signée (rendements, écarts), un taux sans
# signe (volatilité quotidienne), un indice de 0 à 100 (RSI), un multiple (volume du jour sur le
# volume moyen), un score de -1 à +1 (sentiment)
FEATURE_UNITS: dict[str, FeatureUnit] = {
    "rendement_1j": "PERCENT",
    "rendement_5j": "PERCENT",
    "rendement_20j": "PERCENT",
    "volatilite_20j": "RATE",
    "rsi_14": "INDEX",
    "ecart_moyenne_20j": "PERCENT",
    "ecart_moyenne_50j": "PERCENT",
    "volume_relatif_20j": "MULTIPLE",
    "sentiment_actif_7j": "SCORE",
    "sentiment_marche_7j": "SCORE",
}


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel, validate_by_name=True, serialize_by_alias=True
    )


def label_of(feature: str) -> str:
    return FEATURE_LABELS[feature][0].upper() + FEATURE_LABELS[feature][1:]


class FeatureContributionResponse(CamelModel):
    feature: str = Field(examples=["rendement_5j"])
    label: str = Field(examples=["Le rendement des 5 dernières séances"])
    value: float = Field(description="Valeur de la variable ce jour-là")
    unit: FeatureUnit = Field(
        description="Variation signée (PERCENT), taux (RATE), indice 0-100 (INDEX) ou multiple"
    )
    contribution: float = Field(description="Part de la prévision due à la variable (SHAP), signée")


class FeatureImportanceResponse(CamelModel):
    feature: str
    label: str
    importance: float = Field(description="Moyenne des |SHAP| sur l'entraînement", ge=0)


class LimeWeightResponse(CamelModel):
    feature: str
    label: str
    weight: float = Field(description="Poids du modèle linéaire local de LIME, signé")


class ExplanationResponse(CamelModel):
    """L'explication d'une sortie de modèle (XAI-INT, XAI-VIS) : la forme commune d'ExplainCard."""

    method: str
    output_label: str = Field(examples=["Rendement prévu sur 5 séances"])
    base_value: float = Field(description="Sortie moyenne du modèle, avant les variables")
    prediction: float = Field(description="Valeur de base + somme des contributions")
    contributions: list[FeatureContributionResponse] = Field(
        description="Cette prédiction (local), de la plus forte à la plus faible en valeur absolue"
    )
    global_importance: list[FeatureImportanceResponse] = Field(
        description="Le modèle en général (global), de la plus importante à la moins importante"
    )
    lime_weights: list[LimeWeightResponse] = Field(
        description="Complément LIME ; vide sans variables"
    )
    sentence: str = Field(description="L'explication en français simple")


class DataSourceResponse(CamelModel):
    """Une source des données d'entraînement, citée à l'écran (règle d'or 6)."""

    code: str = Field(examples=["YAHOO_FINANCE"])
    name: str
    url: str | None
    licence: str = Field(description="Conditions d'utilisation, citées à l'écran")
    retrieved_at: datetime | None = Field(description="Date de récupération des données")


class AlgorithmScoresResponse(CamelModel):
    algorithm: str = Field(examples=["XGBOOST"])
    label: str = Field(examples=["XGBoost"])
    mean_absolute_error: float = Field(description="Erreur absolue moyenne hors échantillon")
    direction_accuracy: float = Field(description="Part des bonnes directions (0,55 = 55 %)")
    interval_coverage: float = Field(description="Part des réels dans leur intervalle")
    predictions: int
    is_baseline: bool
    beats_baseline: bool = Field(description="Plus petite erreur moyenne que la référence naïve")


class SentimentComparisonResponse(CamelModel):
    """XGBoost sans et avec sentiment, sur les séances testées qui avaient des titres (F-AI-13)."""

    sessions: int = Field(description="Séances testées qui avaient des titres")
    training_sessions: int = Field(description="Séances avec des titres vues à l'apprentissage")
    error_without: float
    error_with: float
    direction_without: float
    direction_with: float
    is_conclusive: bool = Field(description="Assez de séances testées et apprises")


class TrendModelResponse(CamelModel):
    id: UUID
    symbol: str
    version: int
    is_active: bool
    chosen_algorithm: str
    chosen_label: str
    scores: list[AlgorithmScoresResponse]
    global_importance: list[FeatureImportanceResponse]
    data_sources: list[DataSourceResponse]
    has_synthetic_days: bool = Field(description="Au moins une journée d'entraînement synthétique")
    first_day: date
    last_day: date
    first_test_day: date = Field(description="Première prédiction hors échantillon (walk-forward)")
    last_test_day: date
    seed: int
    mlflow_run_id: str
    trained_at: datetime
    sentiment_comparison: SentimentComparisonResponse | None = Field(
        default=None, description="Vide tant qu'aucune séance testée n'a de titre"
    )


class TrendPredictionResponse(CamelModel):
    symbol: str
    last_day: date = Field(description="Dernière clôture connue : la prévision part d'elle")
    last_close: Decimal
    currency: str = Field(examples=["USD"])
    horizon_sessions: int = Field(examples=[5])
    direction: Direction
    expected_change: float = Field(description="Variation prévue sur l'horizon (0,012 = +1,2 %)")
    lower_change: float
    upper_change: float
    interval_level: float = Field(description="Niveau de l'intervalle (0,8 = 80 %)")
    expected_price: Decimal
    baseline_change: float = Field(
        description="Variation prévue par la référence naïve (tendance moyenne), la mesure à battre"
    )
    model: TrendModelResponse
    explanation: ExplanationResponse
    has_synthetic_days: bool
    computed_at: datetime
    disclaimer: str = Field(examples=[DISCLAIMER])


class TrendForecastResponse(CamelModel):
    """Ce que montre la fiche actif : la prédiction, ou rien si aucun modèle n'est entraîné."""

    symbol: str = Field(examples=["KO"])
    prediction: TrendPredictionResponse | None = Field(
        description="Absente tant qu'aucune version n'est active pour l'instrument"
    )


class PredictionAnalysisResponse(CamelModel):
    id: UUID
    symbol: str
    created_at: datetime
    prediction: TrendPredictionResponse


class PredictionAnalysisRequest(CamelModel):
    symbol: str = Field(pattern=SYMBOL_PATTERN, examples=["KO"])


class TrainingRequest(CamelModel):
    symbol: str = Field(pattern=SYMBOL_PATTERN, examples=["KO"])


def importance_response(values: dict[str, float]) -> list[FeatureImportanceResponse]:
    ranked = sorted(values.items(), key=lambda item: item[1], reverse=True)
    return [
        FeatureImportanceResponse(feature=name, label=label_of(name), importance=value)
        for name, value in ranked
    ]


def _comparison_response(
    comparison: SentimentComparison | None,
) -> SentimentComparisonResponse | None:
    if comparison is None:
        return None
    return SentimentComparisonResponse(
        sessions=comparison.sessions,
        training_sessions=comparison.training_sessions,
        error_without=comparison.error_without,
        error_with=comparison.error_with,
        direction_without=comparison.direction_without,
        direction_with=comparison.direction_with,
        is_conclusive=comparison.is_conclusive,
    )


def to_model_response(model: TrendModelVersion) -> TrendModelResponse:
    return TrendModelResponse(
        id=model.id,
        symbol=model.symbol,
        version=model.version,
        is_active=model.is_active,
        chosen_algorithm=model.chosen_algorithm,
        chosen_label=LABELS[model.chosen_algorithm],
        scores=[
            AlgorithmScoresResponse(
                algorithm=scores.code,
                label=LABELS[scores.code],
                mean_absolute_error=scores.mean_absolute_error,
                direction_accuracy=scores.direction_accuracy,
                interval_coverage=scores.interval_coverage,
                predictions=scores.predictions,
                is_baseline=scores.code == NAIVE,
                beats_baseline=model.beats_baseline(scores.code),
            )
            for scores in model.scores
        ],
        global_importance=importance_response(model.global_importance),
        data_sources=[
            DataSourceResponse(
                code=source.code,
                name=source.name,
                url=source.url,
                licence=source.licence,
                retrieved_at=source.retrieved_at,
            )
            for source in model.data_sources
        ],
        sentiment_comparison=_comparison_response(model.sentiment_comparison),
        has_synthetic_days=model.has_synthetic_days,
        first_day=model.first_day,
        last_day=model.last_day,
        first_test_day=model.first_test_day,
        last_test_day=model.last_test_day,
        seed=model.seed,
        mlflow_run_id=model.mlflow_run_id,
        trained_at=model.trained_at,
    )


def _change(log_return: float) -> float:
    return math.expm1(log_return)


def _price(value: float) -> Decimal:
    return Decimal(str(round(value, 6)))


def direction_of(expected_change: float) -> Direction:
    """Hausse, baisse, ou stable si la variation prévue est trop petite pour dire un sens."""
    if expected_change > FLAT_THRESHOLD:
        return "UP"
    if expected_change < -FLAT_THRESHOLD:
        return "DOWN"
    return "FLAT"


def to_prediction_response(prediction: TrendPrediction) -> TrendPredictionResponse:
    expected = _change(prediction.predicted_return)
    explanation = prediction.explanation
    contributions = sorted(
        explanation.contributions, key=lambda item: abs(item.contribution), reverse=True
    )
    return TrendPredictionResponse(
        symbol=prediction.symbol,
        last_day=date.fromisoformat(prediction.last_day),
        last_close=_price(prediction.last_close),
        currency=prediction.currency,
        horizon_sessions=prediction.horizon_sessions,
        direction=direction_of(expected),
        expected_change=expected,
        lower_change=_change(prediction.lower_return),
        upper_change=_change(prediction.upper_return),
        interval_level=prediction.interval_level,
        expected_price=_price(prediction.price_of(prediction.predicted_return)),
        baseline_change=_change(prediction.baseline_return),
        model=to_model_response(prediction.model),
        explanation=ExplanationResponse(
            method=METHODS[prediction.model.chosen_algorithm],
            output_label=f"Rendement logarithmique prévu sur {prediction.horizon_sessions} séances",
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
            global_importance=importance_response(prediction.model.global_importance),
            lime_weights=[
                LimeWeightResponse(feature=name, label=label_of(name), weight=weight)
                for name, weight in sorted(
                    explanation.lime_weights.items(), key=lambda item: abs(item[1]), reverse=True
                )
            ],
            sentence=prediction.sentence,
        ),
        has_synthetic_days=prediction.has_synthetic_days,
        computed_at=prediction.computed_at,
        disclaimer=DISCLAIMER,
    )


def to_analysis_response(analysis: PredictionAnalysis) -> PredictionAnalysisResponse:
    return PredictionAnalysisResponse(
        id=analysis.id,
        symbol=analysis.symbol,
        created_at=analysis.created_at,
        prediction=TrendPredictionResponse.model_validate(analysis.prediction),
    )
