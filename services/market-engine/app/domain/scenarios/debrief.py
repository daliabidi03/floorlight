"""Le débriefing d'une partie (FOR-05 ; ADR-025 D5).

Fiche : docs/formules.md, F-SCN-03.

- Référence : l'investisseur passif, qui garde la répartition de départ sans rien faire.
- Mesures : rendement total, drawdown maximal (F-RSK-06), sur la valeur à la clôture de chaque
  séance, départ compris.
- Objectif : rendement final d'au moins X ; drawdown maximal d'au plus X ; ou valeur finale
  au-dessus de celle de l'investisseur passif.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal

from app.domain.risk_metrics import max_drawdown
from app.domain.scenarios.definition import STARTING_PRICE, ObjectiveKind, Scenario
from app.domain.scenarios.game import RunState, starting_quantities, value_of


@dataclass(frozen=True, slots=True)
class PhaseOutcome:
    """Une phase enfin révélée : ses séances et le mouvement réalisé de chaque actif."""

    title: str
    headline: str
    first_session: int
    last_session: int
    moves: dict[str, float]
    liquidity_factor: float
    # Pourquoi les prix ont bougé ainsi (EXT-82)
    why: str = ""


@dataclass(frozen=True, slots=True)
class Debrief:
    final_value: Decimal
    total_return: float
    max_drawdown: float
    reference_values: tuple[Decimal, ...]
    reference_return: float
    reference_drawdown: float
    is_objective_met: bool
    phases: tuple[PhaseOutcome, ...]


def reference_values(
    scenario: Scenario, closes: Sequence[Mapping[str, Decimal]]
) -> tuple[Decimal, ...]:
    """Valeur de l'investisseur passif à chaque clôture, départ compris."""
    quantities = starting_quantities(scenario)
    cash = scenario.capital - sum(
        (quantity * STARTING_PRICE for quantity in quantities.values()), Decimal(0)
    )
    return tuple(value_of(cash, quantities, prices) for prices in closes)


def _total_return(values: Sequence[Decimal]) -> float:
    return float(values[-1] / values[0] - 1)


def debrief_of(
    scenario: Scenario, closes: Sequence[Mapping[str, Decimal]], state: RunState
) -> Debrief:
    """Le débriefing d'une partie terminée."""
    if state.step < scenario.session_count:
        raise ValueError("Le débriefing vient à la fin de la partie")
    reference = reference_values(scenario, closes)
    total_return = _total_return(state.values)
    drawdown = max_drawdown([float(value) for value in state.values])
    objective = scenario.objective
    if objective.kind is ObjectiveKind.MIN_FINAL_RETURN:
        is_met = total_return >= (objective.threshold or 0.0)
    elif objective.kind is ObjectiveKind.MAX_DRAWDOWN:
        is_met = drawdown <= (objective.threshold or 0.0)
    else:
        is_met = state.values[-1] > reference[-1]
    phases = []
    for index, phase in enumerate(scenario.phases):
        first = scenario.first_session_of(index)
        last = first + phase.sessions - 1
        phases.append(
            PhaseOutcome(
                title=phase.title,
                headline=phase.headline,
                why=phase.why,
                first_session=first,
                last_session=last,
                moves={
                    asset.code: float(closes[last][asset.code] / closes[first - 1][asset.code] - 1)
                    for asset in scenario.assets
                },
                liquidity_factor=phase.liquidity_factor,
            )
        )
    return Debrief(
        final_value=state.values[-1],
        total_return=total_return,
        max_drawdown=drawdown,
        reference_values=reference,
        reference_return=_total_return(reference),
        reference_drawdown=max_drawdown([float(value) for value in reference]),
        is_objective_met=is_met,
        phases=tuple(phases),
    )
