"""Une proposition de répartition et sa composition de départ (IA-PRD-02, ADR-028 D12)."""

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
