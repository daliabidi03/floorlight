"""L'analyse de sensibilité en tornade (EXT-139, F-ST-21).

Une variable à la fois : on ajoute au scénario un « choc type » de cette variable, toutes les
années, dans le sens défavorable puis dans le sens favorable, et l'on mesure de combien bouge la
solvabilité au plus bas. La variable dont la barre est la plus longue est celle qui pèse le plus.

Les chocs types sont des unités de lecture choisies par l'équipe, du même ordre qu'une année
difficile ordinaire : ils sont écrits ici et affichés à l'écran. Un choc favorable peut ne rien
changer : une hausse des marchés ou des garanties ne rapporte rien (ADR-037 D4, par prudence).
"""

from dataclasses import dataclass

from app.domain.bank_panel import Bank
from app.domain.stress_breaking_point import lowest_solvency
from app.domain.stress_chain import CreditSensitivity
from app.domain.stress_scenarios import SHOCK_LABELS, SHOCK_UNITS, Scenario, ShockVariable

PERCENT = 100.0

# Le choc type de chaque variable, dans son sens défavorable (unité de `SHOCK_UNITS`)
STANDARD_SHOCKS: dict[ShockVariable, float] = {
    ShockVariable.GDP_GROWTH: -1.0,
    ShockVariable.UNEMPLOYMENT: 1.0,
    ShockVariable.POLICY_RATE: 1.0,
    ShockVariable.EQUITY_MARKET: -10.0,
    ShockVariable.DEFAULT_RATE: 1.0,
    ShockVariable.COLLATERAL_VALUE: -10.0,
    ShockVariable.REVENUE: -10.0,
    ShockVariable.INFLATION: 1.0,
    ShockVariable.EXCHANGE_RATE: 10.0,
    ShockVariable.OIL_PRICE: 20.0,
    ShockVariable.TOURISM: -10.0,
    ShockVariable.DEPOSIT_RUN: 5.0,
}


@dataclass(frozen=True)
class TornadoBar:
    variable: str
    label: str
    # Le choc type, avec son unité : « -1 point », « -10 % »
    standard_shock: float
    unit: str
    # Écart de la solvabilité au plus bas, en points, par rapport au scénario seul
    adverse_change: float
    favourable_change: float


def shifted(scenario: Scenario, variable: ShockVariable, shift: float) -> Scenario:
    """Le scénario avec `shift` ajouté à une variable, chaque année de l'horizon."""
    shocks = dict(scenario.shocks)
    shocks[variable] = tuple(
        scenario.value(variable, year) + shift for year in range(scenario.horizon)
    )
    return Scenario(scenario.code, scenario.name, scenario.description, shocks, scenario.horizon)


def tornado(bank: Bank, scenario: Scenario, sensitivity: CreditSensitivity) -> list[TornadoBar]:
    """F-ST-21 : une barre par variable, de la plus forte à la plus faible."""
    base = lowest_solvency(bank, scenario, sensitivity)
    bars = []
    for variable, shock in STANDARD_SHOCKS.items():
        adverse = lowest_solvency(bank, shifted(scenario, variable, shock), sensitivity)
        favourable = lowest_solvency(bank, shifted(scenario, variable, -shock), sensitivity)
        bars.append(
            TornadoBar(
                variable=variable.value,
                label=SHOCK_LABELS[variable],
                standard_shock=shock,
                unit=SHOCK_UNITS[variable],
                adverse_change=(adverse - base) * PERCENT,
                favourable_change=(favourable - base) * PERCENT,
            )
        )
    return sorted(bars, key=lambda bar: abs(bar.adverse_change), reverse=True)
