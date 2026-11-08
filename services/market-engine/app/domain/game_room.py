"""La Salle des jeux (EXT-37 à EXT-41, ADR-047) : des niveaux par chapitres, joués sur le moteur de
scénarios de l'Académie, un score, et un rapport de fin de niveau calculé à partir de la partie.

Un niveau est réussi si la partie finit en gain sans que la perte depuis le plus haut dépasse la
contrainte annoncée (F-GAM-01) ; il ouvre le suivant. Score : F-GAM-02 ; rapport : F-GAM-03.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal
from enum import StrEnum

from app.domain.risk_metrics import max_drawdown
from app.domain.scenarios.debrief import Debrief
from app.domain.scenarios.game import ScenarioTrade

# F-GAM-02 : rendement, rendement rapporté à la perte maximale, perte maximale
SCORE_RETURN_WEIGHT = 1000
SCORE_RATIO_WEIGHT = 100
SCORE_DRAWDOWN_WEIGHT = 500
# En dessous d'1 % de perte maximale, le rapport rendement / perte ne s'envole pas
MIN_DRAWDOWN_FOR_RATIO = 0.01
PERCENT = 100
# Une phase où un actif a gagné au moins le double du portefeuille, et 2 % au moins, est manquée
MISSED_GAIN_FACTOR = 2.0
MIN_MISSED_GAIN = 0.02
# Les frais pèsent souvent moins de 0,1 % du capital : deux décimales pour qu'ils se lisent
COST_DECIMALS = 2


class Nature(StrEnum):
    FICTIVE = "FICTIVE"
    SIMULATED = "SIMULATED"
    REAL = "REAL"


NATURE_LABELS = {
    Nature.FICTIVE: "Fictif",
    Nature.SIMULATED: "Simulé",
    Nature.REAL: "Réel",
}


@dataclass(frozen=True, slots=True)
class Level:
    code: str
    chapter: int
    position: int
    scenario_code: str
    nature: Nature
    # Perte maximale depuis le plus haut, annoncée au départ (0,15 = 15 %)
    max_drawdown: float


@dataclass(frozen=True, slots=True)
class LevelOutcome:
    is_passed: bool
    final_return: float
    max_drawdown: float
    score: int


def level_score(total_return: float, drawdown: float) -> int:
    """F-GAM-02 : 1000 R + 100 R / max(D, 1 %) - 500 D, arrondi ; un niveau manqué vaut 0."""
    ratio = total_return / max(drawdown, MIN_DRAWDOWN_FOR_RATIO)
    return round(
        SCORE_RETURN_WEIGHT * total_return
        + SCORE_RATIO_WEIGHT * ratio
        - SCORE_DRAWDOWN_WEIGHT * drawdown
    )


def outcome_of(debrief: Debrief, level: Level) -> LevelOutcome:
    """F-GAM-01 : réussi si la partie finit en gain et si sa perte maximale respecte la
    contrainte."""
    is_passed = debrief.total_return > 0 and debrief.max_drawdown <= level.max_drawdown
    return LevelOutcome(
        is_passed=is_passed,
        final_return=debrief.total_return,
        max_drawdown=debrief.max_drawdown,
        score=level_score(debrief.total_return, debrief.max_drawdown) if is_passed else 0,
    )


def unlocked_levels(levels: Sequence[Level], passed: set[str]) -> set[str]:
    """Le premier niveau est ouvert ; chaque niveau réussi ouvre le suivant, dans l'ordre."""
    ordered = sorted(levels, key=lambda level: level.position)
    opened: set[str] = set()
    for index, level in enumerate(ordered):
        if index == 0 or ordered[index - 1].code in passed:
            opened.add(level.code)
    return opened


def total_score(best_scores: Mapping[str, int]) -> int:
    """Le score cumulé : le meilleur score de chaque niveau, additionnés (une partie par niveau)."""
    return sum(best_scores.values())


def level_report(
    debrief: Debrief,
    values: Sequence[Decimal],
    trades: Sequence[ScenarioTrade],
    level: Level,
    asset_names: Mapping[str, str],
) -> tuple[tuple[str, ...], tuple[str, ...]]:
    """F-GAM-03 : « ce qui s'est passé et pourquoi », puis « ce que vous auriez pu mieux faire »,
    chaque phrase calculée à partir de la partie."""
    happened: list[str] = []
    better: list[str] = []
    capital = values[0]
    phase_returns: list[float] = []
    for phase in debrief.phases:
        own = float(values[phase.last_session] / values[phase.first_session - 1] - 1)
        phase_returns.append(own)
        best_code = max(phase.moves, key=lambda code: phase.moves[code])
        worst_code = min(phase.moves, key=lambda code: phase.moves[code])
        happened.append(
            f"« {phase.title} » : {phase.headline} {asset_names[best_code]} "
            f"{_signed(phase.moves[best_code])}, {asset_names[worst_code]} "
            f"{_signed(phase.moves[worst_code])} ; votre portefeuille {_signed(own)}."
        )
    happened.append(
        f"Vous finissez à {_signed(debrief.total_return)}, l'investisseur passif à "
        f"{_signed(debrief.reference_return)}."
    )
    if debrief.max_drawdown > level.max_drawdown:
        better.append(
            f"Votre perte maximale depuis le plus haut, {_percent(debrief.max_drawdown)}, "
            f"a dépassé la contrainte de {_percent(level.max_drawdown)} : réduire "
            "l'exposition plus tôt l'aurait contenue."
        )
    worst_index = min(range(len(phase_returns)), key=lambda index: phase_returns[index])
    if phase_returns[worst_index] < 0:
        better.append(
            f"Pendant « {debrief.phases[worst_index].title} », votre portefeuille a perdu "
            f"{_percent(-phase_returns[worst_index])} : vendre avant, ou garder plus de "
            "liquidités, aurait limité la perte."
        )
    for phase, own in zip(debrief.phases, phase_returns, strict=True):
        best_code = max(phase.moves, key=lambda code: phase.moves[code])
        gain = phase.moves[best_code]
        if gain >= MIN_MISSED_GAIN and gain >= MISSED_GAIN_FACTOR * max(own, 0.0):
            better.append(
                f"Pendant « {phase.title} », {asset_names[best_code]} a gagné {_percent(gain)} "
                f"et votre portefeuille {_signed(own)} : y être davantage investi aurait rapporté "
                "plus."
            )
            break
    costs = sum(
        (trade.commission + trade.spread_cost + trade.impact_cost for trade in trades), Decimal(0)
    )
    if costs > 0:
        better.append(
            f"{_executions(len(trades))} {_money(costs)} USD en frais et coûts d'exécution, "
            f"soit {_percent(float(costs / capital), COST_DECIMALS)} du capital."
        )
    if not better:
        better.append("Rien à redire : gain, contrainte respectée, et aucune occasion manquée.")
    return tuple(happened), tuple(better)


def drawdown_of(values: Sequence[Decimal]) -> float:
    return max_drawdown([float(value) for value in values])


def _executions(count: int) -> str:
    return "Votre exécution a coûté" if count == 1 else f"Vos {count} exécutions ont coûté"


def _percent(fraction: float, decimals: int = 1) -> str:
    return f"{fraction * PERCENT:.{decimals}f} %".replace(".", ",")


def _signed(fraction: float) -> str:
    """+2,4 % ; -3,1 % ; 0,0 % sans signe, comme à l'écran (CLAUDE.md §3)."""
    rounded = round(fraction * PERCENT, 1)
    sign = "" if rounded == 0 else "+" if rounded > 0 else "-"
    return f"{sign}{abs(rounded):.1f} %".replace(".", ",")


def _money(amount: Decimal) -> str:
    return f"{float(amount):,.2f}".replace(",", " ").replace(".", ",")
