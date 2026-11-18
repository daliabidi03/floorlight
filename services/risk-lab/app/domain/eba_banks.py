"""Les banques du stress test européen, stressées par notre chaîne et comparées à l'EBA
(EXT-172, EXT-173, ADR-095 D5).

Le profil vient de l'exercice de transparence 2025 de l'EBA (fin 2024, millions d'euros) ; le
scénario est l'adverse officiel de l'ESRB pour le pays de la banque. Le ratio suivi est le CET1
« fully loaded », celui que publie l'EBA : nos fonds propres de départ sont donc le CET1, et nos
actifs pondérés le montant total d'exposition au risque (F-ST-31).
"""

import math
from collections.abc import Mapping
from dataclasses import dataclass
from statistics import median

from app.domain.bank_panel import Bank, BankProfile, BankType, DataOrigin
from app.domain.stress_scenarios import Scenario, ShockVariable

PERCENT = 100.0
# En deçà d'un point de CET1, notre chaîne retrouve le résultat de l'EBA
CLOSE_GAP_POINTS = 1.0
# Les seuils usuels de lecture d'une corrélation : faible, moyenne, forte
WEAK_RANKING = 0.2
MEDIUM_RANKING = 0.4
STRONG_RANKING = 0.7
MINIMUM_PAIRS = 2
REQUIRED = (
    "TOTAL_ASSETS",
    "CASH",
    "LOANS_GROSS",
    "LOANS_IMPAIRMENT",
    "SECURITIES",
    "DEPOSITS",
    "DEMAND_DEPOSITS",
    "CET1_CAPITAL",
    "RISK_EXPOSURE",
    "INTEREST_INCOME",
    "INTEREST_EXPENSE",
    "NET_FEES",
    "OTHER_INCOME",
    "ADMINISTRATIVE_EXPENSES",
    "DEPRECIATION",
    "IMPAIRMENT",
    "NET_INCOME",
    "NPL_GROSS",
    "NPL_IMPAIRMENT",
)
EBA_ASSUMPTIONS = (
    "Fonds propres : CET1 fully loaded ; actifs pondérés : montant total d'exposition au risque "
    "(EBA, transparence 2025, fin 2024).",
    "Créances classées : prêts au coût amorti en stade 3 ; leurs dépréciations en couverture.",
    "Actifs liquides : caisse et avoirs en banque centrale seulement.",
)


@dataclass(frozen=True)
class EbaBank:
    lei: str
    name: str
    country: str
    items: Mapping[str, float]


@dataclass(frozen=True)
class SupervisoryComparison:
    """Notre baisse de CET1 et celle de l'EBA, pour une banque, sous le même scénario."""

    lei: str
    name: str
    country: str
    eba_start: float
    eba_minimum: float
    our_start: float
    our_minimum: float
    # Le choc qui pèse le plus dans notre baisse (Shapley, F-ST-16) : il explique l'écart
    main_driver: ShockVariable | None = None

    @property
    def eba_depletion(self) -> float:
        return self.eba_start - self.eba_minimum

    @property
    def our_depletion(self) -> float:
        return self.our_start - self.our_minimum

    @property
    def gap(self) -> float:
        """Positif : notre chaîne voit une baisse plus forte que l'EBA."""
        return self.our_depletion - self.eba_depletion


def is_complete(bank: EbaBank) -> bool:
    return all(code in bank.items for code in REQUIRED)


def eba_profile(items: Mapping[str, float]) -> BankProfile:
    """F-ST-31 : le profil de stress d'une banque à partir des lignes de l'EBA."""
    loans_impairment = abs(items["LOANS_IMPAIRMENT"])
    deposits = items["DEPOSITS"]
    demand = min(items["DEMAND_DEPOSITS"], deposits)
    return BankProfile(
        total_assets=items["TOTAL_ASSETS"],
        financing=items["LOANS_GROSS"] - loans_impairment,
        securities=items["SECURITIES"],
        liquid_assets=items["CASH"],
        demand_deposits=demand,
        term_deposits=deposits - demand,
        participatory_deposits=0.0,
        equity=items["CET1_CAPITAL"],
        risk_weighted_assets=items["RISK_EXPOSURE"],
        net_margin=items["INTEREST_INCOME"] - items["INTEREST_EXPENSE"],
        fees=items["NET_FEES"],
        other_income=items["OTHER_INCOME"],
        operating_expenses=items["ADMINISTRATIVE_EXPENSES"] + items["DEPRECIATION"],
        provisions=items["IMPAIRMENT"],
        net_income=items["NET_INCOME"],
        npl_amount=items["NPL_GROSS"],
        npl_reserves=abs(items["NPL_IMPAIRMENT"]),
        exposures=items["LOANS_GROSS"],
    )


def eba_bank(bank: EbaBank) -> Bank:
    return Bank(
        code=f"EBA-{bank.lei}",
        name=bank.name,
        bank_type=BankType.CONVENTIONAL,
        origin=DataOrigin.REPORTED,
        profile=eba_profile(bank.items),
        assumptions=EBA_ASSUMPTIONS,
        currency="EUR",
        country=bank.country,
    )


def adverse_scenario(country: str, paths: Mapping[ShockVariable, tuple[float, ...]]) -> Scenario:
    """Le scénario adverse de l'ESRB pour un pays, en écart à son scénario de base."""
    return Scenario(
        code=f"EBA_ADVERSE_{country}",
        name=f"Scénario adverse EBA 2025 ({country})",
        description="Le scénario adverse officiel du stress test européen 2025 (ESRB), pour ce "
        "pays, en écart au scénario de base.",
        shocks=dict(paths),
    )


def _ranking_clause(rho: float) -> str:
    """La corrélation des rangs en mots : sous 0,2 en valeur absolue, aucun classement commun."""
    strength = abs(rho)
    if strength < WEAK_RANKING:
        verdict = "elle ne classe pas les banques comme l'EBA"
    elif strength < MEDIUM_RANKING:
        verdict = "elle classe les banques un peu comme l'EBA"
    elif strength < STRONG_RANKING:
        verdict = "elle classe les banques à peu près comme l'EBA"
    else:
        verdict = "elle classe les banques comme l'EBA"
    return f"{verdict} (corrélation des rangs {_number_2(rho)})"


def comparison_answer(comparisons: list[SupervisoryComparison]) -> str:
    """La phrase de validation : banques retrouvées, écart médian, classement."""
    if not comparisons:
        return "Aucune banque à comparer."
    gaps = [item.gap for item in comparisons]
    close = sum(abs(gap) <= CLOSE_GAP_POINTS for gap in gaps)
    middle = median(gaps)
    direction = "plus" if middle > 0 else "moins"
    rho = spearman(
        [item.eba_depletion for item in comparisons], [item.our_depletion for item in comparisons]
    )
    return (
        f"Sur {len(comparisons)} banques, notre chaîne retrouve la baisse de l'EBA à un point "
        f"près pour {close} ; en médiane, elle voit {_points(abs(middle))} de baisse "
        f"en {direction}, mais {_ranking_clause(rho)}."
    )


MARKET_DRIVERS = frozenset(
    {ShockVariable.EQUITY_MARKET, ShockVariable.POLICY_RATE, ShockVariable.COLLATERAL_VALUE}
)


def gap_reason(comparison: SupervisoryComparison) -> str:
    """Pourquoi notre résultat s'écarte de celui de l'EBA, en clair, d'après son choc principal."""
    if abs(comparison.gap) <= CLOSE_GAP_POINTS:
        return "Même ordre de grandeur que l'EBA."
    if comparison.gap < 0:
        return (
            "Moins de baisse que l'EBA : notre chaîne ne compte ni le risque opérationnel et de "
            "conduite, ni le détail du risque de marché que l'EBA ajoute."
        )
    if comparison.main_driver in MARKET_DRIVERS:
        return (
            "Plus de baisse que l'EBA, surtout par les marchés et les taux : notre chaîne "
            "réévalue tous les titres à la juste valeur et refixe le passif plus vite, sans les "
            "couvertures de la banque."
        )
    return (
        "Plus de baisse que l'EBA, surtout par le crédit : notre sensibilité est estimée sur "
        "les banques américaines, pas sur les modèles internes de la banque."
    )


def spearman(first: list[float], second: list[float]) -> float:
    """Corrélation des rangs : 1 si les deux classent les banques dans le même ordre.

    La corrélation de Pearson des rangs moyens : exacte même avec des ex aequo, et égale à
    1 - 6 somme(d²) / (n (n² - 1)) quand il n'y en a pas. Sans dispersion, 0.
    """
    if len(first) < MINIMUM_PAIRS:
        return 0.0
    ranks_first = _ranks(first)
    ranks_second = _ranks(second)
    mean_first = sum(ranks_first) / len(ranks_first)
    mean_second = sum(ranks_second) / len(ranks_second)
    covariance = sum(
        (a - mean_first) * (b - mean_second) for a, b in zip(ranks_first, ranks_second, strict=True)
    )
    spread_first = sum((a - mean_first) ** 2 for a in ranks_first)
    spread_second = sum((b - mean_second) ** 2 for b in ranks_second)
    if spread_first == 0 or spread_second == 0:
        return 0.0
    return covariance / math.sqrt(spread_first * spread_second)


def _ranks(values: list[float]) -> list[float]:
    """Les rangs, de 1 à n ; des ex aequo prennent la moyenne de leurs rangs."""
    order = sorted(range(len(values)), key=lambda index: values[index])
    ranks = [0.0] * len(values)
    position = 0
    while position < len(order):
        end = position
        while end + 1 < len(order) and values[order[end + 1]] == values[order[position]]:
            end += 1
        shared = (position + end) / 2 + 1
        for index in order[position : end + 1]:
            ranks[index] = shared
        position = end + 1
    return ranks


def _number(value: float) -> str:
    return f"{value:.1f}".replace(".", ",")


def _number_2(value: float) -> str:
    return f"{value:.2f}".replace(".", ",")


def _points(value: float) -> str:
    """« 0,8 point », « 1,5 point », « 2,3 points » : le pluriel à partir de deux."""
    return f"{_number(value)} point{'s' if value >= 2 else ''}"
