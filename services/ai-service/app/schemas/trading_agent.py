"""Contrats de l'agent de trading (IA-AGT-01 à 04, ADR-028 D13)."""

from datetime import date, datetime
from enum import StrEnum
from typing import Any
from uuid import UUID

from pydantic import Field

from app.ml.trading_agent import AgentAlgorithm
from app.schemas.trend import DISCLAIMER, FEATURE_UNITS, CamelModel, FeatureUnit
from app.services.trading_agent_service import ACTION_NAMES

METHOD = (
    "L'agent apprend sur les séances anciennes, puis décide seul sur la dernière année, qu'il n'a "
    "jamais vue. Chaque changement de position paie les coûts du modèle d'exécution unique."
)
# Les premiers entraînements, gardés tels quels, ont été expliqués autrement
OCCLUSION_METHOD = (
    "Chaque variable est remise à sa moyenne : l'écart de confiance dans l'action dit ce qu'elle "
    "a pesé."
)


class ReviewVerdict(StrEnum):
    AGREE = "AGREE"
    DISAGREE = "DISAGREE"


class AgentRunRequest(CamelModel):
    symbol: str = Field(pattern=r"^[A-Z0-9][A-Z0-9.=^-]{0,19}$", examples=["KO"])
    algorithm: AgentAlgorithm = Field(description="PPO ou DQN")


class ReviewRequest(CamelModel):
    verdict: ReviewVerdict = Field(description="AGREE : d'accord ; DISAGREE : pas d'accord")


class ComparisonResponse(CamelModel):
    code: str = Field(examples=["AGENT"], description="AGENT, BUY_AND_HOLD, CROSSOVER")
    label: str
    total_return: float
    annual_volatility: float
    sharpe: float
    max_drawdown: float = Field(description="Plus forte baisse, nombre positif")
    trades: int
    exposure: float = Field(description="Part des séances investies")


class RegimeResponse(CamelModel):
    regime: str
    label: str
    sessions: int
    exposure: float = Field(description="Part des séances de ce régime où l'agent était investi")
    strategy: str = Field(description="Ce que la règle propose dans ce régime")


class ImportanceResponse(CamelModel):
    feature: str
    label: str
    effect: float = Field(description="Écart moyen de confiance, explication globale")


class ReasonResponse(CamelModel):
    feature: str
    label: str
    value: float = Field(description="Valeur de la variable ce jour-là")
    unit: FeatureUnit = Field(description="Pour écrire la valeur à l'écran")
    effect: float = Field(description="Positif : la variable poussait à cette action")


class DecisionResponse(CamelModel):
    day: date
    close: float
    action: str = Field(examples=["BUY"], description="HOLD, BUY ou SELL")
    action_label: str
    is_invested: bool = Field(description="Position gardée après la décision")
    confidence: float = Field(description="Confiance de l'agent dans son action, de 0 à 1")
    regime: str | None
    why: str = Field(description="Ce qui a le plus porté la décision, en français simple")
    base_confidence: float | None = Field(
        default=None, description="Valeur de base de SHAP : base + effets = confiance"
    )
    reasons: list[ReasonResponse]
    lime_weights: list[ImportanceResponse] = Field(
        default=[], description="Contrôle LIME, sur les changements de position"
    )
    review: ReviewVerdict | None = Field(description="Votre avis sur cette décision")


class CurvesResponse(CamelModel):
    days: list[date]
    agent: list[float]
    buy_and_hold: list[float]
    crossover: list[float]


class SourceResponse(CamelModel):
    code: str
    name: str
    url: str | None
    licence: str


class AgentRunSummaryResponse(CamelModel):
    id: UUID
    symbol: str
    algorithm: AgentAlgorithm
    computed_at: datetime
    test_first_day: date
    test_last_day: date
    is_synthetic: bool = Field(description="Vrai : une partie de l'historique est synthétique")
    comparison: list[ComparisonResponse]
    seed: int
    training_steps: int


class AgentRunResponse(AgentRunSummaryResponse):
    currency: str
    train_first_day: date
    train_last_day: date
    average_cost_ratio: float = Field(description="Coût moyen d'un changement de position")
    current_regime: str | None
    current_regime_label: str | None
    proposed_strategy: str | None = Field(description="La stratégie proposée pour le régime actuel")
    regimes: list[RegimeResponse]
    importance: list[ImportanceResponse]
    curves: CurvesResponse
    decisions: list[DecisionResponse]
    sources: list[SourceResponse]
    uses_sentiment: bool = Field(
        default=True, description="Faux si l'administrateur a écarté le sentiment"
    )
    method: str = METHOD
    explanation_method: str = OCCLUSION_METHOD
    disclaimer: str = DISCLAIMER


def to_run_summary(content: dict[str, Any]) -> AgentRunSummaryResponse:
    return AgentRunSummaryResponse.model_validate(content, by_name=True)


def to_run_response(content: dict[str, Any]) -> AgentRunResponse:
    decisions = [
        {
            **decision,
            "action_label": ACTION_NAMES[decision["action"]],
            "reasons": [
                {**reason, "unit": FEATURE_UNITS[reason["feature"]]}
                for reason in decision["reasons"]
            ],
        }
        for decision in content["decisions"]
    ]
    return AgentRunResponse.model_validate({**content, "decisions": decisions}, by_name=True)
