"""Les scénarios de stress (ST-SCN-03 à 10, ADR-037 D3).

Un scénario dit, année par année, de combien chaque variable s'écarte de sa trajectoire de base.
Sans écart, la banque reste exactement à son point de départ : c'est la référence de tout résultat.
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.bank_panel import BASE_YEAR

MAX_HORIZON_YEARS = 3
# La première année d'un scénario : celle qui suit les bilans de départ (EXT-70)
FIRST_SCENARIO_YEAR = BASE_YEAR + 1


class ShockVariable(StrEnum):
    """Unité entre parenthèses ; un écart en points se lit par rapport à la situation de base."""

    GDP_GROWTH = "GDP_GROWTH"  # points de croissance, dans l'année
    UNEMPLOYMENT = "UNEMPLOYMENT"  # points de chômage, en niveau
    POLICY_RATE = "POLICY_RATE"  # points de taux, en niveau
    EQUITY_MARKET = "EQUITY_MARKET"  # % de baisse des marchés, en niveau
    DEFAULT_RATE = "DEFAULT_RATE"  # points de créances classées ajoutés dans l'année
    COLLATERAL_VALUE = "COLLATERAL_VALUE"  # % de baisse des garanties, en niveau
    REVENUE = "REVENUE"  # % de baisse des commissions et autres revenus
    # EXT-165, ADR-095 D3 : inflation, change, pétrole, tourisme et retraits de dépôts
    INFLATION = "INFLATION"  # points d'inflation, en niveau
    EXCHANGE_RATE = "EXCHANGE_RATE"  # % de dépréciation de la monnaie face au dollar, en niveau
    OIL_PRICE = "OIL_PRICE"  # % de variation du prix du Brent, en niveau
    TOURISM = "TOURISM"  # % de variation des recettes du tourisme, en niveau
    DEPOSIT_RUN = "DEPOSIT_RUN"  # % des dépôts retirés dans l'année


SHOCK_LABELS = {
    ShockVariable.GDP_GROWTH: "Croissance du PIB",
    ShockVariable.UNEMPLOYMENT: "Chômage",
    ShockVariable.POLICY_RATE: "Taux d'intérêt",
    ShockVariable.EQUITY_MARKET: "Marchés financiers",
    ShockVariable.DEFAULT_RATE: "Défaut des emprunteurs",
    ShockVariable.COLLATERAL_VALUE: "Valeur des garanties",
    ShockVariable.REVENUE: "Revenus",
    ShockVariable.INFLATION: "Inflation",
    ShockVariable.EXCHANGE_RATE: "Change",
    ShockVariable.OIL_PRICE: "Prix du pétrole",
    ShockVariable.TOURISM: "Recettes du tourisme",
    ShockVariable.DEPOSIT_RUN: "Retraits de dépôts",
}


SHOCK_UNITS = {
    ShockVariable.GDP_GROWTH: "points",
    ShockVariable.UNEMPLOYMENT: "points",
    ShockVariable.POLICY_RATE: "points",
    ShockVariable.EQUITY_MARKET: "%",
    ShockVariable.DEFAULT_RATE: "points",
    ShockVariable.COLLATERAL_VALUE: "%",
    ShockVariable.REVENUE: "%",
    ShockVariable.INFLATION: "points",
    ShockVariable.EXCHANGE_RATE: "%",
    ShockVariable.OIL_PRICE: "%",
    ShockVariable.TOURISM: "%",
    ShockVariable.DEPOSIT_RUN: "%",
}


@dataclass(frozen=True)
class Scenario:
    code: str
    name: str
    description: str
    # Une valeur par année ; une variable absente reste sur sa trajectoire de base
    shocks: dict[ShockVariable, tuple[float, ...]]
    horizon: int = MAX_HORIZON_YEARS

    def value(self, variable: ShockVariable, year: int) -> float:
        """L'écart d'une variable une année donnée (0 pour la première), ou zéro."""
        path = self.shocks.get(variable, ())
        return path[year] if year < len(path) else 0.0

    def scaled(self, factor: float) -> Scenario:
        return Scenario(
            code=self.code,
            name=self.name,
            description=self.description,
            shocks={
                variable: tuple(value * factor for value in path)
                for variable, path in self.shocks.items()
            },
            horizon=self.horizon,
        )


# Ce qu'un écart peut valoir : au-delà, un curseur ne décrit plus un scénario lisible
SHOCK_BOUNDS = {
    ShockVariable.GDP_GROWTH: (-15.0, 5.0),
    ShockVariable.UNEMPLOYMENT: (-5.0, 20.0),
    # Bornes élargies par ADR-095 : les taux de 2003 aux États-Unis (-5,1 points) et le rendement
    # grec à 10 ans de 2012 (+17,3 points) sont des valeurs observées
    ShockVariable.POLICY_RATE: (-8.0, 20.0),
    ShockVariable.EQUITY_MARKET: (-80.0, 30.0),
    ShockVariable.DEFAULT_RATE: (-2.0, 20.0),
    ShockVariable.COLLATERAL_VALUE: (-60.0, 20.0),
    ShockVariable.REVENUE: (-60.0, 20.0),
    ShockVariable.INFLATION: (-10.0, 30.0),
    ShockVariable.EXCHANGE_RATE: (-30.0, 100.0),
    ShockVariable.OIL_PRICE: (-80.0, 200.0),
    ShockVariable.TOURISM: (-90.0, 50.0),
    ShockVariable.DEPOSIT_RUN: (0.0, 60.0),
}


def out_of_bounds(shocks: dict[ShockVariable, tuple[float, ...]]) -> list[ShockVariable]:
    """Les variables dont un écart sort de ses bornes (ST-SCN-01)."""
    return [
        variable
        for variable, path in shocks.items()
        if any(
            not SHOCK_BOUNDS[variable][0] <= value <= SHOCK_BOUNDS[variable][1] for value in path
        )
    ]


NO_SHOCK = Scenario("NO_SHOCK", "Sans choc", "La trajectoire de base.", {})


def combine(scenarios: list[Scenario], code: str, name: str) -> Scenario:
    """Plusieurs chocs à la fois (ST-SCN-10) : leurs écarts s'additionnent année par année."""
    horizon = max(scenario.horizon for scenario in scenarios)
    shocks = {
        variable: tuple(
            sum(scenario.value(variable, year) for scenario in scenarios) for year in range(horizon)
        )
        for variable in ShockVariable
        if any(variable in scenario.shocks for scenario in scenarios)
    }
    description = " ; ".join(scenario.name for scenario in scenarios)
    return Scenario(code, name, description, shocks, horizon)


RATE_SHOCK = Scenario(
    "RATE_SHOCK",
    "Hausse des taux",
    "Les taux montent de 3 points et y restent deux ans.",
    {ShockVariable.POLICY_RATE: (3.0, 3.0, 2.0)},
)
MARKET_CRASH = Scenario(
    "MARKET_CRASH",
    "Chute des marchés",
    f"Les marchés perdent 30 % en {FIRST_SCENARIO_YEAR} et ne remontent que lentement.",
    {ShockVariable.EQUITY_MARKET: (-30.0, -25.0, -15.0)},
)
UNEMPLOYMENT_RISE = Scenario(
    "UNEMPLOYMENT_RISE",
    "Hausse du chômage",
    "Le chômage monte de 4 points en deux ans.",
    {ShockVariable.UNEMPLOYMENT: (2.0, 4.0, 3.0)},
)
RECESSION = Scenario(
    "RECESSION",
    "Récession",
    "La croissance perd 4 points, puis 2 ; le chômage suit.",
    {
        ShockVariable.GDP_GROWTH: (-4.0, -2.0, 0.0),
        ShockVariable.UNEMPLOYMENT: (1.5, 3.0, 2.5),
        ShockVariable.REVENUE: (-5.0, -5.0, 0.0),
    },
)
DEFAULT_WAVE = Scenario(
    "DEFAULT_WAVE",
    "Vague de défauts",
    "Les créances classées gagnent 3 points, puis 2, puis 1.",
    {ShockVariable.DEFAULT_RATE: (3.0, 2.0, 1.0)},
)
ASSET_QUALITY = Scenario(
    "ASSET_QUALITY",
    "Dégradation des actifs",
    "Les garanties perdent 20 % de leur valeur : chaque impayé coûte plus cher.",
    {
        ShockVariable.COLLATERAL_VALUE: (-10.0, -20.0, -20.0),
        ShockVariable.DEFAULT_RATE: (1.0, 1.0, 0.0),
    },
)
REVENUE_DROP = Scenario(
    "REVENUE_DROP",
    "Chute des revenus",
    "Les commissions et les autres revenus baissent de 20 %.",
    {ShockVariable.REVENUE: (-20.0, -20.0, -10.0)},
)
SIMULTANEOUS_SHOCKS = combine(
    [RECESSION, RATE_SHOCK, MARKET_CRASH], "SIMULTANEOUS", "Chocs simultanés"
)

PREDEFINED_SCENARIOS = (
    RATE_SHOCK,
    MARKET_CRASH,
    UNEMPLOYMENT_RISE,
    RECESSION,
    DEFAULT_WAVE,
    ASSET_QUALITY,
    REVENUE_DROP,
    SIMULTANEOUS_SHOCKS,
)


# Les scénarios publiés par la plateforme dont une partie se déduit par les liens estimés
# (EXT-165, ADR-095 D3) : on n'écrit ici que ce que l'auteur fixe ; croissance, chômage et taux
# s'en déduisent quand une de leurs causes bouge. Chaque valeur est calibrée sur un épisode
# observé, dit dans SCENARIO_RATIONALES (stress_guide.py).
DINAR_SHOCK = Scenario(
    "DINAR_SHOCK",
    "Choc de change du dinar",
    "Le dinar perd un quart de sa valeur face au dollar en trois ans ; l'inflation monte.",
    {
        ShockVariable.EXCHANGE_RATE: (10.0, 20.0, 25.0),
        ShockVariable.INFLATION: (1.5, 3.0, 3.5),
    },
)
OIL_SHOCK = Scenario(
    "OIL_SHOCK",
    "Choc pétrolier",
    "Le baril monte de 40 % puis redescend ; l'inflation suit, et le taux avec elle.",
    {
        ShockVariable.OIL_PRICE: (40.0, 30.0, 10.0),
        ShockVariable.INFLATION: (1.5, 2.5, 1.0),
    },
)
LIQUIDITY_CRISIS = Scenario(
    "LIQUIDITY_CRISIS",
    "Crise de liquidité",
    "Un dixième des dépôts part la première année, la moitié de cela la suivante.",
    {ShockVariable.DEPOSIT_RUN: (10.0, 5.0, 0.0)},
)
TOURISM_CREDIT = Scenario(
    "TOURISM_CREDIT",
    "Choc de crédit : tourisme",
    "Les recettes du tourisme chutent de 40 % ; les hôtels remboursent mal.",
    {
        ShockVariable.TOURISM: (-40.0, -40.0, -20.0),
        ShockVariable.DEFAULT_RATE: (0.34, 0.34, 0.34),
    },
)
REAL_ESTATE_CREDIT = Scenario(
    "REAL_ESTATE_CREDIT",
    "Choc de crédit : immobilier",
    "Les biens perdent un cinquième de leur valeur ; les promoteurs remboursent mal.",
    {
        ShockVariable.COLLATERAL_VALUE: (-10.0, -20.0, -20.0),
        ShockVariable.DEFAULT_RATE: (0.4, 0.4, 0.4),
    },
)
LINKED_SCENARIOS = (DINAR_SHOCK, OIL_SHOCK, LIQUIDITY_CRISIS, TOURISM_CREDIT, REAL_ESTATE_CREDIT)


def predefined(code: str) -> Scenario | None:
    return next((item for item in PREDEFINED_SCENARIOS if item.code == code), None)
