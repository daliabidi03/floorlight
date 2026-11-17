"""Le résultat d'un entraînement de l'agent, figé tel que montré (ADR-028 D13)."""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class ReasonLine:
    feature: str
    label: str
    value: float
    effect: float


@dataclass(frozen=True)
class ImportanceLine:
    feature: str
    label: str
    effect: float


@dataclass(frozen=True)
class DecisionLine:
    """Une décision du journal : l'état, l'action, la confiance, l'explication (IA-AGT-04)."""

    day: str
    close: float
    action: str
    is_invested: bool
    confidence: float
    regime: str | None
    why: str
    # La confiance moyenne des séances d'entraînement : base + effets = confiance (F-AI-19)
    base_confidence: float
    reasons: list[ReasonLine]
    # Contrôle LIME, sur les changements de position et la dernière séance
    lime_weights: list[ImportanceLine]


@dataclass(frozen=True)
class ComparisonLine:
    """L'agent ou une référence, sur la même période et avec les mêmes coûts."""

    code: str
    label: str
    total_return: float
    annual_volatility: float
    sharpe: float
    max_drawdown: float
    trades: int
    exposure: float


@dataclass(frozen=True)
class RegimeLine:
    """Un régime de la période de test : ce que l'agent y a fait, ce que la règle propose."""

    regime: str
    label: str
    sessions: int
    exposure: float
    strategy: str


@dataclass(frozen=True)
class Curves:
    days: list[str]
    agent: list[float]
    buy_and_hold: list[float]
    crossover: list[float]


@dataclass(frozen=True)
class SourceLine:
    code: str
    name: str
    url: str | None
    licence: str


@dataclass(frozen=True)
class AgentRun:
    # Faux quand l'administrateur a écarté le sentiment des entraînements (ADM-04)
    uses_sentiment: bool
    explanation_method: str
    id: UUID
    symbol: str
    algorithm: str
    currency: str
    computed_at: str
    seed: int
    training_steps: int
    train_first_day: str
    train_last_day: str
    test_first_day: str
    test_last_day: str
    is_synthetic: bool
    average_cost_ratio: float
    current_regime: str | None
    current_regime_label: str | None
    proposed_strategy: str | None
    comparison: list[ComparisonLine]
    regimes: list[RegimeLine]
    importance: list[ImportanceLine]
    curves: Curves
    decisions: list[DecisionLine]
    sources: list[SourceLine]
    # L'entraînement dans MLflow (EXT-148) ; vide pour un entraînement d'avant le 17/11/2026
    model_run_id: str | None = None
