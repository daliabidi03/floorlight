"""Contrats de l'agent de trading (IA-AGT-01 à 04, ADR-028 D13)."""

from datetime import date, datetime
from enum import StrEnum
from typing import Any
from uuid import UUID

from pydantic import Field

from app.domain.explanation_text import FEATURE_LABELS
from app.domain.trading_agent import RISK_AVERSION
from app.domain.trend_features import ALL_FEATURE_NAMES
from app.ml.trading_agent import HIDDEN_LAYERS, AgentAlgorithm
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


class ModelCardFactResponse(CamelModel):
    """Une ligne de la fiche du modèle : ce qu'elle dit, et sa valeur pour cet entraînement."""

    label: str
    value: str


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
    model_card: list[ModelCardFactResponse] = Field(
        default_factory=list, description="La fiche du modèle (EXT-148)"
    )
    limits: list[str] = Field(default_factory=list, description="Ce que ce résultat ne dit pas")
    model_run_id: str | None = Field(
        default=None, description="L'entraînement dans MLflow ; vide avant le 17/11/2026"
    )


def to_run_summary(content: dict[str, Any]) -> AgentRunSummaryResponse:
    return AgentRunSummaryResponse.model_validate(content, by_name=True)


NARROW_NO_BREAK_SPACE = chr(0x202F)
PERCENT = 100
TEST_SESSIONS_TEXT = "252"


def _french_date(day: str) -> str:
    year, month, number = day.split("-")
    return f"{number}/{month}/{year}"


def _rate(value: float, digits: int) -> str:
    return f"{value * PERCENT:.{digits}f}".replace(".", ",") + f"{NARROW_NO_BREAK_SPACE}%"


def _thousands(value: int) -> str:
    """Un nombre entier à la française : « 40 000 », milliers séparés par une espace fine."""
    return f"{value:,}".replace(",", NARROW_NO_BREAK_SPACE)


def model_card(content: dict[str, Any]) -> list[ModelCardFactResponse]:
    """F-AI-17 à F-AI-19 : ce qui a fait l'agent, lu dans l'entraînement et dans son code."""
    features = [FEATURE_LABELS[name] for name in ALL_FEATURE_NAMES]
    sources = ", ".join(source["name"] for source in content.get("sources", [])) or "non précisée"
    network = " et ".join(str(size) for size in HIDDEN_LAYERS)
    facts = [
        (
            "Méthode",
            f"apprentissage par renforcement, {content['algorithm']} (Stable-Baselines3), "
            f"réseau de deux couches de {network} neurones, "
            f"{_thousands(content['training_steps'])} pas d'entraînement, "
            f"graine {content['seed']}",
        ),
        ("Données", f"cours quotidiens de {content['symbol']} : {sources}"),
        (
            "Entraînement",
            f"du {_french_date(content['train_first_day'])} au "
            f"{_french_date(content['train_last_day'])}",
        ),
        (
            "Test",
            f"du {_french_date(content['test_first_day'])} au "
            f"{_french_date(content['test_last_day'])} : les {TEST_SESSIONS_TEXT} dernières "
            "séances, jamais vues à l'entraînement ; la mise à l'échelle est apprise sur "
            "l'entraînement seul",
        ),
        (
            "Ce que l'agent voit",
            "; ".join(features) + " ; et s'il est investi ou non",
        ),
        (
            "Ce qu'il peut faire",
            "attendre, tout acheter, tout vendre ; jamais de vente à découvert",
        ),
        (
            "Récompense",
            "chaque jour, le rendement logarithmique ln(V1 / V0), moins λ fois la baisse record "
            f"nouvellement atteinte depuis le plus haut ; λ = {RISK_AVERSION:g}",
        ),
        (
            "Coûts",
            "fourchette, impact et frais du modèle d'exécution unique, payés à chaque "
            "changement de "
            f"position : {_rate(content['average_cost_ratio'], 3)} en moyenne sur le test",
        ),
        (
            "Version",
            content.get("model_run_id") or "non enregistrée (entraînement d'avant le 17/11/2026)",
        ),
    ]
    return [ModelCardFactResponse(label=label, value=value) for label, value in facts]


def limits_of(content: dict[str, Any]) -> list[str]:
    """Ce que ce résultat ne dit pas, en clair (ADR-028 D13)."""
    limits = [
        "Une seule graine : un autre tirage donnerait un autre agent, et d'autres chiffres.",
        "Une seule année de test, sans validation glissante : une bonne année ne prouve pas "
        "une méthode.",
        "Tout ou rien : l'agent ne dose pas sa position et ne vend jamais à découvert.",
        "Le passé ne dit pas l'avenir : l'agent n'a jamais vu les séances qui viennent.",
    ]
    if content.get("is_synthetic"):
        limits.append(
            "Une partie de l'historique est synthétique : le résultat n'est pas celui du "
            "marché réel."
        )
    if not content.get("uses_sentiment", True):
        limits.append(
            "Le ton des actualités a été écarté par l'administration pour cet entraînement."
        )
    return limits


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
    return AgentRunResponse.model_validate(
        {
            **content,
            "decisions": decisions,
            "model_card": [fact.model_dump() for fact in model_card(content)],
            "limits": limits_of(content),
        },
        by_name=True,
    )
