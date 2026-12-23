"""Scénarios de marché (F-SCN-01 à F-SCN-03), sur un scénario calculé à la main.

Deux actifs, capital 10 000, la moitié investie au départ dans A (50 unités à 100), le reste en
liquidités. Volatilités nulles : les cours ne suivent que le mouvement des phases.
Phase 1 (5 séances) : A +10 %, soit 110 ; phase 2 (5 séances) : A -20 %, soit 88 ; B ne bouge pas.
"""

import json
import math
from dataclasses import replace
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from app.domain.instrument import AssetClass
from app.domain.scenarios.debrief import debrief_of, reference_values
from app.domain.scenarios.definition import (
    AssetMove,
    HistoricalReplay,
    Objective,
    ObjectiveKind,
    Phase,
    Scenario,
    ScenarioAsset,
)
from app.domain.scenarios.game import (
    RunState,
    ScenarioOrder,
    advance,
    cancel_orders,
    phase_costs,
    place_order,
    start_state,
)
from app.domain.scenarios.objective_text import objective_text
from app.domain.scenarios.paths import generate_closes, rebased_closes
from app.services.scenario_codec import scenario_from_json, scenario_to_json
from floorlight_execution_model import ExecutionParameters, OrderSide

SCENARIOS_FILE = Path(__file__).parents[3] / "alembic" / "data" / "scenarios_de_marche.json"
CRISES_FILE = Path(__file__).parents[3] / "alembic" / "data" / "crises_reelles.json"
STILL = AssetMove(0.0, 0.0)
FREE = ExecutionParameters(
    spread_bps=Decimal(0),
    commission_bps=Decimal(0),
    impact_coefficient=Decimal(0),
    max_participation=Decimal(1),
    default_annual_volatility=Decimal("0.2"),
    default_daily_volume=Decimal(1_000_000),
)


BASE = Scenario(
    code="a-la-main",
    title="À la main",
    summary="Résumé",
    context="Contexte",
    inspiration="Inspiration",
    lesson="Leçon",
    capital=Decimal(10_000),
    assets=(
        ScenarioAsset("A", "Actif A", AssetClass.EQUITY),
        ScenarioAsset("B", "Actif B", AssetClass.BOND),
    ),
    allocation={"A": 0.5},
    phases=(
        Phase(5, "La hausse", "A monte", {"A": AssetMove(0.10, 0.0), "B": STILL}),
        Phase(5, "La chute", "A baisse", {"A": AssetMove(-0.20, 0.0), "B": STILL}, 2.0),
    ),
    objective=Objective(ObjectiveKind.MIN_FINAL_RETURN, 0.0),
)


def scenario(objective: Objective | None = None, **changes: Any) -> Scenario:
    """Le scénario à la main, avec d'autres valeurs : les bornes sont revérifiées."""
    return replace(BASE, objective=objective or BASE.objective, **changes)


HAND = scenario()
CLOSES = generate_closes(HAND, seed=7)
PARAMETERS = {"A": FREE, "B": FREE}


def play_to_the_end(state: RunState, target: Scenario = HAND) -> RunState:
    while state.step < target.session_count:
        state = advance(state, target, CLOSES, PARAMETERS, 5)
    return state


class TestWorstMove:
    """Le choc montré à l'administrateur (audit du 23/12/2026)."""

    def test_is_the_deepest_fall_of_a_phase(self) -> None:
        assert HAND.worst_move == (HAND.assets[0], -0.20)

    def test_is_empty_when_nothing_falls(self) -> None:
        assert scenario(phases=(HAND.phases[0], HAND.phases[0])).worst_move is None

    def test_a_real_crisis_has_no_shock_of_ours(self) -> None:
        history = HistoricalReplay(date(2020, 2, 19), date(2020, 3, 4), {"A": "SPY", "B": "TLT"})
        assert scenario(history=history).worst_move is None


class TestDefinition:
    def test_bounds_are_explained(self) -> None:
        with pytest.raises(ValueError, match="Durée totale"):
            scenario(phases=(Phase(5, "T", "N", {"A": STILL, "B": STILL}),))
        with pytest.raises(ValueError, match="mouvement de chaque actif"):
            scenario(
                phases=(
                    Phase(5, "T", "N", {"A": STILL}),
                    Phase(5, "T", "N", {"A": STILL, "B": STILL}),
                )
            )
        with pytest.raises(ValueError, match="100 %"):
            scenario(allocation={"A": 0.7, "B": 0.4})
        with pytest.raises(ValueError, match="Code"):
            scenario(code="Le Krach")
        with pytest.raises(ValueError, match="Mouvement"):
            AssetMove(-0.95, 0.2)
        with pytest.raises(ValueError, match="seuil"):
            Objective(ObjectiveKind.MAX_DRAWDOWN)

    def test_phases_and_sessions(self) -> None:
        assert HAND.session_count == 10
        assert HAND.phase_of(5) == 0
        assert HAND.phase_of(6) == 1
        assert HAND.first_session_of(1) == 6

    def test_the_delivered_scenarios_are_valid(self) -> None:
        """Les cinq scénarios livrés (FOR-05) passent les bornes du domaine et se relisent tels
        quels par le codec."""
        items = json.loads(SCENARIOS_FILE.read_text(encoding="utf-8"))["scenarios"]
        scenarios = [scenario_from_json(item) for item in items]
        assert [item.code for item in scenarios] == [
            "krach",
            "hausse-des-taux",
            "bulle",
            "flash-crash",
            "crise-de-liquidite",
        ]
        for item, delivered in zip(items, scenarios, strict=True):
            assert scenario_to_json(delivered) == item


class TestPaths:
    def test_the_real_crises_are_valid_and_dated(self) -> None:
        crises = json.loads(CRISES_FILE.read_text(encoding="utf-8"))

        scenarios = [scenario_from_json(item) for item in crises]

        assert [item.code for item in scenarios] == ["crise-2008", "covid-2020", "taux-2022"]
        for crisis in scenarios:
            assert crisis.history is not None
            assert all(any(ch.isdigit() for ch in phase.headline) for phase in crisis.phases)

    def test_real_closes_keep_the_real_returns(self) -> None:
        # 200 puis 220 : +10 %, soit 100 puis 110, quelle que soit l'échelle du cours
        rows = rebased_closes(
            {"A": [Decimal(200), Decimal(220)], "B": [Decimal(1), Decimal("0.9")]}
        )

        assert rows[0] == {"A": Decimal("100.00"), "B": Decimal("100.00")}
        assert rows[1] == {"A": Decimal("110.00"), "B": Decimal("90.00")}

    def test_each_phase_ends_exactly_on_its_move(self) -> None:
        # (1,1)^(1/5) par séance ; 110 à la fin de la phase 1, 110 x 0,8 = 88 à la fin
        assert CLOSES[0] == {"A": Decimal(100), "B": Decimal(100)}
        assert CLOSES[1]["A"] == Decimal("101.92")
        assert CLOSES[5]["A"] == Decimal(110)
        assert CLOSES[10]["A"] == Decimal(88)
        assert {row["B"] for row in CLOSES} == {Decimal(100)}

    @settings(max_examples=30)
    @given(st.integers(min_value=0, max_value=10_000))
    def test_noise_draws_the_path_but_keeps_the_phase_move(self, seed: int) -> None:
        noisy = scenario(
            phases=(
                Phase(5, "T", "N", {"A": AssetMove(0.10, 0.5), "B": AssetMove(0.0, 0.1)}),
                Phase(5, "T", "N", {"A": AssetMove(-0.20, 0.8), "B": STILL}),
            )
        )
        closes = generate_closes(noisy, seed)
        assert float(closes[5]["A"]) == pytest.approx(110, abs=0.011)
        assert float(closes[10]["A"]) == pytest.approx(88, abs=0.011)
        assert generate_closes(noisy, seed) == closes

    def test_two_seeds_draw_two_paths(self) -> None:
        noisy = scenario(
            phases=(
                Phase(5, "T", "N", {"A": AssetMove(0.10, 0.5), "B": STILL}),
                Phase(5, "T", "N", {"A": AssetMove(-0.20, 0.8), "B": STILL}),
            )
        )
        assert generate_closes(noisy, 1)[2] != generate_closes(noisy, 2)[2]


class TestGame:
    def test_start_buys_the_allocation_at_100(self) -> None:
        state = start_state(HAND, CLOSES)
        assert state.quantities == {"A": Decimal(50), "B": Decimal(0)}
        assert state.cash == Decimal(5_000)
        assert state.values == (Decimal(10_000),)

    def test_an_order_waits_for_the_next_open(self) -> None:
        state = advance(start_state(HAND, CLOSES), HAND, CLOSES, PARAMETERS, 5)
        assert state.step == 5
        # Décidé à la clôture de la séance 5 (A à 110), exécuté à l'ouverture de la 6 : 110
        state = place_order(state, HAND, ScenarioOrder("A", OrderSide.SELL, Decimal(50)))
        assert state.quantities["A"] == 50
        state = advance(state, HAND, CLOSES, PARAMETERS, 1)
        [sale] = state.trades
        assert (sale.session, sale.price, sale.quantity) == (6, Decimal(110), Decimal(50))
        assert state.cash == Decimal(10_500)
        assert state.pending == ()

    def test_hand_calculated_debrief(self) -> None:
        # Passif : 50 A + 5 000 ; au plus haut 10 500, à la fin 50 x 88 + 5 000 = 9 400 (-6 %),
        # drawdown 1 100 / 10 500 = 10,476 %. Actif : tout vendu à 110, 10 500 jusqu'au bout (+5 %)
        state = advance(start_state(HAND, CLOSES), HAND, CLOSES, PARAMETERS, 5)
        state = place_order(state, HAND, ScenarioOrder("A", OrderSide.SELL, Decimal(50)))
        result = debrief_of(HAND, CLOSES, play_to_the_end(state))

        assert result.final_value == Decimal(10_500)
        assert result.total_return == pytest.approx(0.05)
        assert result.max_drawdown == pytest.approx(0.0)
        assert result.reference_values[-1] == Decimal(9_400)
        assert result.reference_return == pytest.approx(-0.06)
        assert result.reference_drawdown == pytest.approx(1_100 / 10_500)
        assert result.is_objective_met is True
        assert [phase.moves["A"] for phase in result.phases] == pytest.approx([0.10, -0.20])
        assert (result.phases[1].first_session, result.phases[1].last_session) == (6, 10)

    def test_each_objective(self) -> None:
        passive = play_to_the_end(start_state(HAND, CLOSES))
        drawdown_10 = scenario(Objective(ObjectiveKind.MAX_DRAWDOWN, 0.10))
        drawdown_11 = scenario(Objective(ObjectiveKind.MAX_DRAWDOWN, 0.11))
        beat = scenario(Objective(ObjectiveKind.BEAT_REFERENCE))
        assert debrief_of(HAND, CLOSES, passive).is_objective_met is False
        assert debrief_of(drawdown_10, CLOSES, passive).is_objective_met is False
        assert debrief_of(drawdown_11, CLOSES, passive).is_objective_met is True
        # L'investisseur passif ne se bat pas lui-même
        assert debrief_of(beat, CLOSES, passive).is_objective_met is False
        assert reference_values(HAND, CLOSES)[-1] == passive.values[-1]

    def test_sales_pass_before_purchases_and_purchases_fit_the_cash(self) -> None:
        state = start_state(HAND, CLOSES)
        state = place_order(state, HAND, ScenarioOrder("B", OrderSide.BUY, Decimal(1_000)))
        state = place_order(state, HAND, ScenarioOrder("A", OrderSide.SELL, Decimal(50)))
        state = advance(state, HAND, CLOSES, PARAMETERS, 1)
        # Vente de 50 A à 100 (5 000), puis achat de B : 10 000 de liquidités, 100 B à 100
        assert [(trade.asset, trade.side) for trade in state.trades] == [
            ("A", OrderSide.SELL),
            ("B", OrderSide.BUY),
        ]
        bought = state.trades[1]
        assert (bought.requested, bought.quantity) == (Decimal(1_000), Decimal(100))
        assert state.cash == Decimal(0)

    def test_orders_are_checked(self) -> None:
        state = start_state(HAND, CLOSES)
        with pytest.raises(ValueError, match="découvert"):
            place_order(state, HAND, ScenarioOrder("A", OrderSide.SELL, Decimal(51)))
        state = place_order(state, HAND, ScenarioOrder("A", OrderSide.SELL, Decimal(30)))
        with pytest.raises(ValueError, match="découvert"):
            place_order(state, HAND, ScenarioOrder("A", OrderSide.SELL, Decimal(21)))
        with pytest.raises(ValueError, match="entière"):
            place_order(state, HAND, ScenarioOrder("A", OrderSide.BUY, Decimal("1.5")))
        with pytest.raises(ValueError, match="pas dans le scénario"):
            place_order(state, HAND, ScenarioOrder("Z", OrderSide.BUY, Decimal(1)))
        assert cancel_orders(state).pending == ()
        with pytest.raises(ValueError, match="1 à 5"):
            advance(state, HAND, CLOSES, PARAMETERS, 6)
        finished = play_to_the_end(start_state(HAND, CLOSES))
        with pytest.raises(ValueError, match="terminée"):
            place_order(finished, HAND, ScenarioOrder("A", OrderSide.SELL, Decimal(1)))
        with pytest.raises(ValueError, match="terminée"):
            advance(finished, HAND, CLOSES, PARAMETERS, 1)

    def test_advancing_stops_at_the_last_session(self) -> None:
        state = advance(start_state(HAND, CLOSES), HAND, CLOSES, PARAMETERS, 5)
        state = advance(state, HAND, CLOSES, PARAMETERS, 5)
        assert state.step == 10
        assert len(state.values) == 11


def test_a_liquidity_crisis_multiplies_spread_and_impact_and_divides_volume() -> None:
    base = ExecutionParameters(
        spread_bps=Decimal(10),
        commission_bps=Decimal(5),
        impact_coefficient=Decimal("0.1"),
        max_participation=Decimal("0.1"),
        default_annual_volatility=Decimal("0.2"),
        default_daily_volume=Decimal(800_000),
    )
    costs = phase_costs(base, AssetMove(-0.25, 0.6), 8.0)
    assert costs.parameters.spread_bps == Decimal(80)
    assert costs.parameters.impact_coefficient == Decimal("0.8")
    assert costs.parameters.commission_bps == Decimal(5)
    assert costs.average_daily_volume == Decimal(100_000)
    assert costs.annual_volatility == Decimal("0.6")
    assert math.isclose(float(phase_costs(base, STILL, 1.0).annual_volatility), 0.2)


def test_objectives_are_written_in_plain_french() -> None:
    nbsp = "\u00a0"
    assert objective_text(Objective(ObjectiveKind.MIN_FINAL_RETURN, -0.05)) == (
        f"Finir avec une perte de 5{nbsp}% au plus."
    )
    assert objective_text(Objective(ObjectiveKind.MIN_FINAL_RETURN, 0.0)) == "Finir sans perte."
    assert objective_text(Objective(ObjectiveKind.MIN_FINAL_RETURN, 0.075)) == (
        f"Finir avec un gain d'au moins 7,5{nbsp}%."
    )
    assert objective_text(Objective(ObjectiveKind.MAX_DRAWDOWN, 0.1)) == (
        f"Ne jamais perdre plus de 10{nbsp}% depuis le plus haut."
    )
    assert objective_text(Objective(ObjectiveKind.BEAT_REFERENCE)).startswith("Faire mieux")
