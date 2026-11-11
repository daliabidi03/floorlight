"""Le résultat d'un stress test, figé tel que montré (ST-MDL-01 à 05, ST-RES-01)."""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class IndicatorLine:
    code: str
    label: str
    # La valeur de départ, puis une par année du scénario
    start: float
    values: list[float]
    zones: list[str]


@dataclass(frozen=True)
class BankResult:
    bank_code: str
    bank_name: str
    bank_type: str
    origin: str
    indicators: list[IndicatorLine]
    credit_losses: float
    market_losses: float
    revenue_losses: float
    absorbed_by_depositors: float
    equity_impact: float
    capital_need: float
    resilience_score: float
    years_before_breach: int | None
    worst_zone: str


@dataclass(frozen=True)
class ShockLine:
    variable: str
    label: str
    values: list[float]


@dataclass(frozen=True)
class StressRun:
    id: UUID
    scenario_code: str
    scenario_name: str
    scenario_description: str
    horizon: int
    shocks: list[ShockLine]
    banks: list[BankResult]
    computed_at: str
    # Sensibilités de crédit estimées sur les banques américaines (F-ST-03)
    gdp_sensitivity: float
    unemployment_sensitivity: float
    rate_sensitivity: float
    # Les bilans de départ (fin d'année) : l'année n du scénario est `base_year + n` (EXT-70)
    base_year: int
