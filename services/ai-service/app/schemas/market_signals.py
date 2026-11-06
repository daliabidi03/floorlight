"""Contrats des signaux de marché (IA-PRD-03) : régime, anomalies et comparaison des détecteurs.

Les rendements sont des fractions (0,012 = +1,2 %), comme dans `schemas/trend.py`.
"""

import math
from datetime import date, datetime
from typing import Literal

from pydantic import Field

from app.domain.market_signals import Regime, RegimeOfDay, RegimeSpan
from app.domain.training_data import DataSourceInfo
from app.schemas.trend import (
    DISCLAIMER,
    FEATURE_UNITS,
    CamelModel,
    DataSourceResponse,
    FeatureContributionResponse,
    LimeWeightResponse,
    label_of,
)
from app.services.market_signal_service import MarketAnomaly, MarketSignals

AnomalyDetector = Literal["ZSCORE", "ISOLATION_FOREST"]
METHOD = (
    "Z-score sur les 60 séances précédentes (référence simple) et Isolation Forest réentraînée "
    "chaque trimestre sur le seul passé, expliquée par SHAP (TreeExplainer). Les rendements du "
    "tableau sont logarithmiques, d'où un léger écart avec la variation de la séance"
)
REGIME_LABELS = {
    Regime.CALM_RISE: "Hausse calme",
    Regime.AGITATED_RISE: "Hausse agitée",
    Regime.CALM_FALL: "Baisse calme",
    Regime.AGITATED_FALL: "Baisse agitée",
}
REGIME_SENTENCES = {
    Regime.CALM_RISE: "Le cours est au-dessus de sa moyenne des 50 séances, "
    "et sa volatilité reste proche de sa normale de l'année.",
    Regime.AGITATED_RISE: "Le cours est au-dessus de sa moyenne des 50 séances, "
    "mais sa volatilité dépasse nettement sa normale de l'année.",
    Regime.CALM_FALL: "Le cours est sous sa moyenne des 50 séances, "
    "et sa volatilité reste proche de sa normale de l'année.",
    Regime.AGITATED_FALL: "Le cours est sous sa moyenne des 50 séances, "
    "et sa volatilité dépasse nettement sa normale de l'année.",
}


class CurrentRegimeResponse(CamelModel):
    code: Regime
    label: str = Field(examples=["Hausse calme"])
    sentence: str = Field(description="Ce que dit ce régime, en français simple")
    since: date = Field(description="Première séance de ce régime")
    sessions: int = Field(description="Nombre de séances passées dans ce régime")
    trend_gap: float = Field(description="Écart de la clôture à sa moyenne des 50 séances")
    volatility_ratio: float = Field(
        description="Volatilité des 20 séances rapportée à sa médiane de l'année écoulée"
    )


class RegimePeriodResponse(CamelModel):
    code: Regime
    label: str
    first_day: date
    last_day: date
    sessions: int


class MarketAnomalyResponse(CamelModel):
    day: date
    change: float = Field(description="Variation de la séance")
    z_score: float | None = Field(description="Écart à la moyenne des 60 séances précédentes")
    detectors: list[AnomalyDetector] = Field(description="Les détecteurs qui l'ont signalée")
    forest_score: float | None = Field(description="Écart à la frontière apprise par la forêt")
    base_value: float | None = Field(description="Profondeur moyenne d'isolement (SHAP)")
    contributions: list[FeatureContributionResponse] = Field(
        description="Une contribution négative pousse la séance vers l'anomalie (SHAP)"
    )
    sentence: str = Field(description="Pourquoi cette séance est inhabituelle")
    lime_weights: list[LimeWeightResponse] = Field(
        default=[],
        description="Contrôle LIME ; vide pour le seul z-score ou une analyse plus ancienne",
    )


class DetectorComparisonResponse(CamelModel):
    tested_sessions: int = Field(description="Séances jugées par les deux détecteurs")
    first_tested_day: date | None
    zscore_anomalies: int
    forest_anomalies: int
    common_anomalies: int


class MarketSignalsResponse(CamelModel):
    symbol: str
    last_day: date | None = Field(description="Dernière clôture connue ; rien sans historique")
    regime: CurrentRegimeResponse | None = Field(
        description="Rien tant que l'historique compte moins de 70 séances"
    )
    regime_periods: list[RegimePeriodResponse]
    anomalies: list[MarketAnomalyResponse] = Field(
        description="De la plus récente à la plus ancienne"
    )
    comparison: DetectorComparisonResponse
    method: str
    data_sources: list[DataSourceResponse]
    has_synthetic_days: bool = Field(description="Au moins une journée produite par un modèle")
    computed_at: datetime
    disclaimer: str


def _current_regime(regime: RegimeOfDay, span: RegimeSpan) -> CurrentRegimeResponse:
    return CurrentRegimeResponse(
        code=regime.regime,
        label=REGIME_LABELS[regime.regime],
        sentence=REGIME_SENTENCES[regime.regime],
        since=date.fromisoformat(span.first_day),
        sessions=span.sessions,
        trend_gap=regime.trend_gap,
        volatility_ratio=regime.volatility_ratio,
    )


def source_response(source: DataSourceInfo) -> DataSourceResponse:
    return DataSourceResponse(
        code=source.code,
        name=source.name,
        url=source.url,
        licence=source.licence,
        retrieved_at=source.retrieved_at,
    )


def _detectors(anomaly: MarketAnomaly) -> list[AnomalyDetector]:
    detectors: list[AnomalyDetector] = []
    if anomaly.is_zscore_anomaly:
        detectors.append("ZSCORE")
    if anomaly.is_forest_anomaly:
        detectors.append("ISOLATION_FOREST")
    return detectors


def _anomaly(anomaly: MarketAnomaly) -> MarketAnomalyResponse:
    return MarketAnomalyResponse(
        day=date.fromisoformat(anomaly.day),
        change=math.expm1(anomaly.log_return),
        z_score=anomaly.z_score,
        detectors=_detectors(anomaly),
        forest_score=anomaly.forest_score,
        base_value=anomaly.base_value,
        contributions=[
            FeatureContributionResponse(
                feature=item.feature,
                label=label_of(item.feature),
                value=item.value,
                unit=FEATURE_UNITS[item.feature],
                contribution=item.contribution,
            )
            for item in sorted(anomaly.contributions, key=lambda item: item.contribution)
        ],
        sentence=anomaly.sentence,
        lime_weights=[
            LimeWeightResponse(feature=name, label=label_of(name), weight=weight)
            for name, weight in sorted(
                anomaly.lime_weights.items(), key=lambda item: abs(item[1]), reverse=True
            )
        ],
    )


def to_market_signals_response(signals: MarketSignals) -> MarketSignalsResponse:
    comparison = signals.comparison
    return MarketSignalsResponse(
        symbol=signals.symbol,
        last_day=None if signals.last_day is None else date.fromisoformat(signals.last_day),
        regime=(
            None
            if signals.regime is None or signals.regime_span is None
            else _current_regime(signals.regime, signals.regime_span)
        ),
        regime_periods=[
            RegimePeriodResponse(
                code=period.regime,
                label=REGIME_LABELS[period.regime],
                first_day=date.fromisoformat(period.first_day),
                last_day=date.fromisoformat(period.last_day),
                sessions=period.sessions,
            )
            for period in signals.regime_periods
        ],
        anomalies=[_anomaly(anomaly) for anomaly in signals.anomalies],
        comparison=DetectorComparisonResponse(
            tested_sessions=comparison.tested_sessions,
            first_tested_day=(
                None
                if comparison.first_tested_day is None
                else date.fromisoformat(comparison.first_tested_day)
            ),
            zscore_anomalies=comparison.zscore_anomalies,
            forest_anomalies=comparison.forest_anomalies,
            common_anomalies=comparison.common_anomalies,
        ),
        method=METHOD,
        data_sources=[source_response(source) for source in signals.sources],
        has_synthetic_days=signals.has_synthetic_days,
        computed_at=signals.computed_at,
        disclaimer=DISCLAIMER,
    )
