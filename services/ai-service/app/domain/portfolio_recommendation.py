"""Une proposition de répartition et sa composition de départ (IA-PRD-02, ADR-028 D12)."""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Protocol
from uuid import UUID

CURRENT = "CURRENT"
EQUAL_WEIGHT = "EQUAL_WEIGHT"
RISK_PARITY = "RISK_PARITY"
MARKOWITZ_ML = "MARKOWITZ_ML"


class PortfolioNotFoundError(Exception):
    """Ce portefeuille n'existe pas, ou pas pour ce propriétaire."""


class HoldingsUnavailableError(Exception):
    """core-api ne répond pas."""


@dataclass(frozen=True)
class Holding:
    symbol: str
    value: Decimal


@dataclass(frozen=True)
class PortfolioHoldings:
    portfolio_id: UUID
    reference_currency: str
    cash: Decimal
    holdings: list[Holding]
    is_valuation_complete: bool


class HoldingsSource(Protocol):
    def holdings(self, portfolio_id: UUID, owner_id: UUID) -> PortfolioHoldings: ...


# En dessous d'un dixième de point de volatilité, le changement ne se lit pas
MIN_RISK_CHANGE = 0.001
RISK_CHANGE_METHOD = (
    "Décomposition d'Euler, exacte : la part de risque de chaque ligne, avant et après, explique "
    "tout l'écart de volatilité. Ce n'est pas SHAP : une répartition vient d'un calcul, pas d'un "
    "modèle appris ; le rendement attendu s'explique, lui, dans le score de chaque actif."
)


@dataclass(frozen=True)
class ProposedLine:
    symbol: str
    current_weight: float
    target_weight: float
    current_risk_share: float
    target_risk_share: float
    expected_return: float | None
    sentence: str


@dataclass(frozen=True)
class Allocation:
    """Une répartition, son risque annuel, et son rendement attendu si le modèle en donne un."""

    method: str
    expected_return: float | None
    volatility: float


@dataclass(frozen=True)
class Proposal:
    allocation: Allocation
    lines: list[ProposedLine]


@dataclass(frozen=True)
class PastResult:
    """Ce qu'une méthode aurait donné sur des séances qu'elle n'avait pas vues (F-AI-16)."""

    method: str
    total_return: float
    annual_volatility: float
    max_drawdown: float


@dataclass(frozen=True)
class Recommendation:
    id: UUID
    portfolio_id: UUID
    reference_currency: str
    invested_value: Decimal
    is_valuation_complete: bool
    current: Allocation
    equal_weight: Allocation
    proposals: list[Proposal]
    past_results: list[PastResult]
    past_sessions: int
    first_day: str
    last_day: str
    # La version du modèle de rendement, vide sans modèle actif : Markowitz n'est alors pas proposé
    return_model_version: int | None
    return_model_beats_baseline: bool | None
    has_synthetic_days: bool
    computed_at: datetime


def risk_change_of(
    line: ProposedLine | Mapping[str, float], volatility_before: float, volatility_after: float
) -> float:
    """F-AI-20 : ce qu'une ligne change au risque du portefeuille, en points de volatilité.

    Part de risque multipliée par la volatilité (décomposition d'Euler), après moins avant : la
    somme des lignes donne exactement l'écart de volatilité entre les deux portefeuilles.
    """
    target = line["target_risk_share"] if isinstance(line, Mapping) else line.target_risk_share
    current = line["current_risk_share"] if isinstance(line, Mapping) else line.current_risk_share
    return float(target) * volatility_after - float(current) * volatility_before


def _points(change: float) -> str:
    value = round(abs(change) * 100, 1)
    unit = "point" if value < 2 else "points"
    return f"{value:.1f} {unit}".replace(".", ",")


def risk_change_sentence(changes: dict[str, float]) -> str:
    """Le changement de risque en français simple, avec la ligne qui pèse le plus de chaque côté."""
    total = sum(changes.values())
    if abs(total) < MIN_RISK_CHANGE:
        return "Le risque du portefeuille ne change presque pas."
    verb = "monte" if total > 0 else "baisse"
    sign = 1 if total > 0 else -1
    helping = max(changes, key=lambda symbol: sign * changes[symbol])
    against = max(changes, key=lambda symbol: -sign * changes[symbol])
    sentence = f"Le risque {verb} de {_points(total)}, surtout à cause de {helping}"
    if total < 0:
        sentence = f"Le risque {verb} de {_points(total)}, surtout grâce à {helping}"
    if sign * changes[against] < 0:
        pull = "le freine" if total > 0 else "l'augmente"
        sentence += f" ; {against} {pull} de {_points(changes[against])}"
    return f"{sentence}."


def line_sentence(
    symbol: str, current_weight: float, target_weight: float, current_risk_share: float
) -> str:
    """Pourquoi une ligne bouge, en une phrase : ce qu'elle pèse en capital et en risque."""
    held = f"{current_weight * 100:.0f} % du capital"
    risk = f"{current_risk_share * 100:.0f} % du risque"
    target = f"{target_weight * 100:.0f} %"
    if abs(target_weight - current_weight) < 0.005:
        return f"{symbol} pèse {held} et {risk} : sa part ne change pas."
    verb = "monte" if target_weight > current_weight else "baisse"
    return f"{symbol} pèse {held} et {risk} : sa part {verb} à {target}."
