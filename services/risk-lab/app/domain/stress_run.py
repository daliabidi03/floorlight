"""Le résultat d'un stress test, figé tel que montré (ST-MDL-01 à 05, ST-RES-01)."""

from dataclasses import dataclass, field
from uuid import UUID

from app.domain.credit_vasicek import CreditRisk
from app.domain.liquidity_stress import BankLiquidity
from app.domain.stress_breaking_point import BreakingPoint
from app.domain.stress_sensitivity import TornadoBar
from app.domain.supervisory_results import PeerPosition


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
    # La devise des montants : un test d'avant le 18/11/2026 était en dinars (EXT-172)
    currency: str = "TND"


@dataclass(frozen=True)
class ShockLine:
    variable: str
    label: str
    values: list[float]


@dataclass(frozen=True)
class SeverityBank:
    """Une banque à un niveau de sévérité : ce que dit le verdict (EXT-135)."""

    bank_code: str
    lowest_solvency: float
    lowest_liquidity: float
    capital_need: float
    is_fragile: bool


@dataclass(frozen=True)
class SeverityResult:
    severity: str
    label: str
    factor: float
    supervisory_analogue: str
    justification: str
    shocks: list[ShockLine]
    banks: list[SeverityBank]


@dataclass(frozen=True)
class BankTornado:
    bank_code: str
    bars: list[TornadoBar]


@dataclass(frozen=True)
class BankPeers:
    """La baisse de solvabilité d'une banque, située parmi les résultats publiés (EXT-141)."""

    bank_code: str
    depletion: float
    positions: list[PeerPosition]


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
    # Ce qu'un professionnel attend (EXT-135, EXT-139, EXT-140) ; vide pour un test plus ancien
    severity: str = "MODERATE"
    severity_levels: list[SeverityResult] = field(default_factory=list)
    breaking_points: list[BreakingPoint] = field(default_factory=list)
    tornadoes: list[BankTornado] = field(default_factory=list)
    credit: list[CreditRisk] = field(default_factory=list)
    liquidity: list[BankLiquidity] = field(default_factory=list)
    peers: list[BankPeers] = field(default_factory=list)
