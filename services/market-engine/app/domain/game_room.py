"""La Salle des jeux (EXT-37 à EXT-41, ADR-047) : des niveaux par chapitres, joués sur le moteur de
scénarios de l'Académie, un score, et un rapport de fin de niveau calculé à partir de la partie.

Un niveau est réussi si la partie finit en gain sans que la perte depuis le plus haut dépasse la
contrainte annoncée (F-GAM-01) ; il ouvre le suivant. Score : F-GAM-02 ; rapport : F-GAM-03.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from decimal import Decimal
from enum import StrEnum

from app.domain.risk_metrics import max_drawdown
from app.domain.scenarios.debrief import Debrief
from app.domain.scenarios.definition import (
    MAX_CAPITAL,
    MAX_PHASE_SESSIONS,
    MAX_SESSIONS,
    MIN_CAPITAL,
    MIN_SESSIONS,
    Phase,
    Scenario,
)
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
# Perte autorisée qu'un administrateur peut régler (EXT-49) : de 2 % à 50 % depuis le plus haut
MIN_ALLOWED_LOSS = 0.02
MAX_ALLOWED_LOSS = 0.5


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
    # Réglages de l'administrateur (EXT-49) : désactivé, le niveau est fermé à tous les joueurs ;
    # capital et durée remplacent ceux du scénario quand ils sont donnés
    is_enabled: bool = True
    capital: Decimal | None = None
    session_count: int | None = None


@dataclass(frozen=True, slots=True)
class LevelSettings:
    """Ce qu'un administrateur règle sur un niveau (EXT-49), vérifié ici avant d'être enregistré."""

    is_enabled: bool
    max_drawdown: float
    capital: Decimal | None = None
    session_count: int | None = None

    def __post_init__(self) -> None:
        if not MIN_ALLOWED_LOSS <= self.max_drawdown <= MAX_ALLOWED_LOSS:
            raise ValueError("La perte autorisée va de 2 % à 50 %")
        if self.capital is not None and not MIN_CAPITAL <= self.capital <= MAX_CAPITAL:
            raise ValueError("Le capital de départ va de 1 000 à 10 000 000")
        if self.session_count is not None and not (
            MIN_SESSIONS <= self.session_count <= MAX_SESSIONS
        ):
            raise ValueError(f"La durée va de {MIN_SESSIONS} à {MAX_SESSIONS} séances")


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


def unlocked_levels(
    levels: Sequence[Level], passed: set[str], start_position: int | None = None
) -> set[str]:
    """Le premier niveau est ouvert ; chaque niveau réussi ouvre le suivant, dans l'ordre. Le test
    de niveau (EXT-249) ouvre en plus tous les niveaux jusqu'à celui du départ."""
    ordered = sorted(levels, key=lambda level: level.position)
    opened: set[str] = set()
    for index, level in enumerate(ordered):
        is_before_start = start_position is not None and level.position <= start_position
        if index == 0 or is_before_start or ordered[index - 1].code in passed:
            opened.add(level.code)
    return opened


def level_is_open(
    level: Level,
    *,
    unlocked: set[str],
    access: Mapping[str, bool],
    is_tester: bool,
    is_playable: bool,
) -> bool:
    """Un niveau ouvert pour ce joueur (EXT-47, EXT-49). Un scénario archivé ferme tout ; un
    administrateur qui teste a tout le reste ouvert ; sinon un niveau désactivé est fermé, puis le
    choix de l'administrateur pour ce joueur l'emporte sur l'ordre des réussites."""
    if not is_playable:
        return False
    if is_tester:
        return True
    if not level.is_enabled:
        return False
    return access.get(level.code, level.code in unlocked)


def rescaled_phases(phases: Sequence[Phase], total: int) -> tuple[Phase, ...]:
    """Les phases d'un scénario ramenées à `total` séances (EXT-49) : chacune garde sa part de la
    durée (plus forts restes), au moins une séance, et son mouvement total ; seul le rythme change.
    Exemple : 8, 6, 6, 5 (25 séances) ramenées à 10 → 3, 3, 2, 2."""
    current = sum(phase.sessions for phase in phases)
    if not len(phases) <= total <= len(phases) * MAX_PHASE_SESSIONS:
        raise ValueError(
            f"Ce scénario se joue en {len(phases)} à {len(phases) * MAX_PHASE_SESSIONS} séances"
        )
    shares = [phase.sessions * total / current for phase in phases]
    sessions = [min(MAX_PHASE_SESSIONS, max(1, int(share))) for share in shares]
    indexes = range(len(phases))
    # Une séance de plus à la phase la plus en retard sur sa part, une de moins à la plus en avance
    while sum(sessions) < total:
        late = max(
            (index for index in indexes if sessions[index] < MAX_PHASE_SESSIONS),
            key=lambda index: shares[index] - sessions[index],
        )
        sessions[late] += 1
    while sum(sessions) > total:
        early = max(
            (index for index in indexes if sessions[index] > 1),
            key=lambda index: sessions[index] - shares[index],
        )
        sessions[early] -= 1
    return tuple(
        replace(phase, sessions=count) for phase, count in zip(phases, sessions, strict=True)
    )


def adjusted_scenario(scenario: Scenario, level: Level) -> Scenario:
    """Le scénario tel que ce niveau le fait jouer : son capital et sa durée, s'ils sont réglés.
    Une crise réelle garde sa durée : ses séances sont celles qui ont eu lieu (règle d'or 19)."""
    adjusted = scenario
    if level.capital is not None:
        adjusted = replace(adjusted, capital=level.capital)
    if level.session_count is not None and scenario.history is None:
        adjusted = replace(adjusted, phases=rescaled_phases(scenario.phases, level.session_count))
    return adjusted


@dataclass(frozen=True, slots=True)
class PublicLevelCounts:
    """Ce qu'un visiteur sait de la Salle des jeux (ADR-063 D4) : des comptes, rien d'un joueur."""

    levels: int
    chapters: int
    by_nature: dict[Nature, int]


def public_level_counts(levels: Sequence[Level], playable: set[str]) -> PublicLevelCounts:
    """Les niveaux qu'un joueur peut rencontrer : activés, et dont le scénario est jouable.

    Un niveau désactivé par l'administrateur (EXT-49) ou au scénario archivé n'est pas compté.
    """
    offered = [level for level in levels if level.is_enabled and level.scenario_code in playable]
    return PublicLevelCounts(
        levels=len(offered),
        chapters=len({level.chapter for level in offered}),
        by_nature={
            nature: sum(1 for level in offered if level.nature == nature) for nature in Nature
        },
    )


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
