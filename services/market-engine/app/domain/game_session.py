"""Avant et pendant une partie de la Salle des jeux (EXT-152, EXT-153) : la durée choisie et le
briefing du niveau.

**Durée.** Un niveau se joue en 15, 20, 25 ou 30 minutes. 15 minutes est la partie telle que le
scénario l'écrit ; plus longue, une partie fictive ou simulée a plus de séances, donc plus de
décisions (chaque phase garde sa part de la durée et son mouvement, F-GAM-08). Une crise réelle
garde ses séances, celles qui ont eu lieu (règle d'or 19) : seul le rythme de l'horloge change.
L'horloge avance d'une séance toutes les `minutes x 60 / séances` secondes.
Exemple : 20 séances choisies en 30 minutes deviennent 40 séances, une toutes les 45 secondes.
"""

from dataclasses import dataclass, replace
from decimal import Decimal

from app.domain.game_room import rescaled_phases
from app.domain.scenarios.definition import (
    MAX_PHASE_SESSIONS,
    MAX_SESSIONS,
    MIN_SESSIONS,
    ObjectiveKind,
    Scenario,
)
from app.domain.scenarios.objective_text import objective_text

DURATION_CHOICES = (15, 20, 25, 30)
REFERENCE_MINUTES = 15
SECONDS_PER_MINUTE = 60
PERCENT = 100


def sessions_for(scenario: Scenario, minutes: int) -> int:
    """Le nombre de séances d'une partie de `minutes` minutes."""
    current = sum(phase.sessions for phase in scenario.phases)
    if scenario.history is not None:
        return current
    lowest = max(MIN_SESSIONS, len(scenario.phases))
    highest = min(MAX_SESSIONS, len(scenario.phases) * MAX_PHASE_SESSIONS)
    return max(lowest, min(highest, round(current * minutes / REFERENCE_MINUTES)))


def with_duration(scenario: Scenario, minutes: int) -> Scenario:
    """Le scénario ramené à la durée choisie ; une crise réelle n'est jamais changée."""
    if minutes not in DURATION_CHOICES:
        raise ValueError("Une partie dure 15, 20, 25 ou 30 minutes")
    sessions = sessions_for(scenario, minutes)
    if scenario.history is not None or sessions == sum(phase.sessions for phase in scenario.phases):
        return scenario
    return replace(scenario, phases=rescaled_phases(scenario.phases, sessions))


def seconds_per_session(sessions: int, minutes: int) -> float:
    """Le rythme de l'horloge pour finir la partie dans la durée choisie."""
    return minutes * SECONDS_PER_MINUTE / sessions


@dataclass(frozen=True, slots=True)
class Briefing:
    """Ce qu'on sait avant de jouer : le contexte, l'objectif, les règles, la perte permise et ce
    qu'il faut surveiller. Rien de ce qui va arriver n'est dit."""

    context: str
    objective: str
    allowed_loss: float
    rules: list[str]
    watch: list[str]
    sessions: int
    is_real: bool


NARROW_NO_BREAK_SPACE = chr(0x202F)


def _amount(value: Decimal) -> str:
    return f"{value:,.0f}".replace(",", NARROW_NO_BREAK_SPACE)


def _percent(value: float) -> str:
    return f"{value * PERCENT:.0f}{NARROW_NO_BREAK_SPACE}%"


def briefing_of(scenario: Scenario, max_drawdown: float) -> Briefing:
    names = ", ".join(asset.name for asset in scenario.assets)
    invested = sum(scenario.allocation.values())
    rules = [
        f"Capital de départ : {_amount(scenario.capital)} USD, dont {_percent(invested)} déjà "
        "investis.",
        "Vous avancez séance par séance, ou l'horloge avance seule au rythme de la durée choisie.",
        "Chaque ordre paie la fourchette, le glissement et les frais du modèle d'exécution unique.",
        f"Au-delà de {_percent(max_drawdown)} de perte depuis le plus haut, le niveau est perdu, "
        "même si vous finissez en gain.",
    ]
    watch = [
        f"Les actifs : {names}.",
        "Le titre des actualités au début de chaque phase.",
        "Votre perte depuis le plus haut, affichée en continu.",
    ]
    if scenario.objective.kind is ObjectiveKind.BEAT_REFERENCE:
        watch.append("L'investisseur passif, qui garde l'allocation de départ jusqu'au bout.")
    return Briefing(
        context=scenario.context,
        objective=objective_text(scenario.objective),
        allowed_loss=max_drawdown,
        rules=rules,
        watch=watch,
        sessions=sum(phase.sessions for phase in scenario.phases),
        is_real=scenario.history is not None,
    )
