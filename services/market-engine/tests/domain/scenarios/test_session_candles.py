"""Les chandeliers d'une partie (EXT-82, F-SCN-05), sur le scénario calculé à la main."""

import json
from dataclasses import replace
from decimal import Decimal
from pathlib import Path

from hypothesis import given, settings
from hypothesis import strategies as st

from app.domain.scenarios.definition import AssetMove, Phase, Scenario
from app.domain.scenarios.paths import generate_closes
from app.domain.scenarios.session_candles import (
    RealBar,
    SessionCandle,
    rebased_candles,
    simulated_candles,
)
from app.services.scenario_codec import scenario_from_json
from tests.domain.scenarios.test_scenarios import HAND, STILL


def agitated(volatility: float) -> Scenario:
    """Le scénario à la main, avec de la volatilité sur A : le chemin d'une séance bouge."""
    return replace(
        HAND,
        phases=(
            Phase(5, "La hausse", "A monte", {"A": AssetMove(0.10, volatility), "B": STILL}),
            Phase(5, "La chute", "A baisse", {"A": AssetMove(-0.20, volatility), "B": STILL}),
        ),
    )


def test_without_volatility_a_candle_goes_straight_from_the_previous_close() -> None:
    closes = generate_closes(HAND, seed=7)

    candles = simulated_candles(HAND, closes, seed=7, up_to=10)

    # Phase 1 : A monte de 10 % en 5 séances, en ligne droite (échelle logarithmique)
    first = candles[0]["A"]
    assert first.open == Decimal("100.00")
    assert first.close == closes[1]["A"]
    assert (first.high, first.low) == (first.close, first.open)
    # Séance 6, la chute : la bougie s'ouvre sur 110 et descend
    sixth = candles[5]["A"]
    assert sixth.open == Decimal("110.00")
    assert (sixth.high, sixth.low) == (sixth.open, sixth.close)
    assert candles[0]["B"] == SessionCandle(*(Decimal("100.00"),) * 4)


@settings(max_examples=40, deadline=None)
@given(seed=st.integers(min_value=0, max_value=2**31 - 1), volatility=st.floats(0.05, 1.5))
def test_each_candle_frames_its_open_and_close_and_closes_never_change(
    seed: int, volatility: float
) -> None:
    target = agitated(volatility)
    closes = generate_closes(target, seed)

    candles = simulated_candles(target, closes, seed, up_to=target.session_count)

    assert len(candles) == target.session_count
    for session, row in enumerate(candles, start=1):
        candle = row["A"]
        assert candle.open == closes[session - 1]["A"]
        assert candle.close == closes[session]["A"]
        assert candle.low <= min(candle.open, candle.close) <= max(candle.open, candle.close)
        assert candle.high >= max(candle.open, candle.close)
    # La même partie montre toujours les mêmes bougies
    assert simulated_candles(target, closes, seed, up_to=3) == candles[:3]


def test_a_real_bar_is_rebased_like_the_closes_of_the_game() -> None:
    # Clôture du premier jour 50 : chaque prix * 100 / 50
    bars = [
        RealBar(Decimal(49), Decimal(51), Decimal(48), Decimal(50)),
        RealBar(Decimal(51), Decimal("53"), Decimal("49.5"), Decimal(52)),
    ]

    (candle,) = [row["KO"] for row in rebased_candles({"KO": bars})]

    assert (candle.open, candle.high, candle.low, candle.close) == (
        Decimal("102.00"),
        Decimal("106.00"),
        Decimal("99.00"),
        Decimal("104.00"),
    )


WHY_FILE = Path(__file__).parents[3] / "alembic" / "data" / "pourquoi_des_phases.json"
DELIVERED_FILES = ("scenarios_de_marche.json", "salle_des_jeux.json", "crises_reelles.json")


def test_every_delivered_phase_says_why_prices_move() -> None:
    whys = json.loads(WHY_FILE.read_text(encoding="utf-8"))["scenarios"]
    data = WHY_FILE.parent
    delivered = []
    for name in DELIVERED_FILES:
        content = json.loads((data / name).read_text(encoding="utf-8"))
        delivered += content["scenarios"] if isinstance(content, dict) else content

    for scenario in delivered:
        titles = [phase["title"] for phase in scenario["phases"]]
        assert set(whys[scenario["code"]]) == set(titles), scenario["code"]
        explained = [
            {**phase, "why": whys[scenario["code"]][phase["title"]]} for phase in scenario["phases"]
        ]
        # Le domaine accepte chaque texte (longueur), et le codec le relit
        relu = scenario_from_json({**scenario, "phases": explained})
        assert all(phase.why.endswith(".") for phase in relu.phases)
