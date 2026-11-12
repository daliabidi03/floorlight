"""La Salle des jeux (EXT-40, EXT-41), sur des exemples calculés à la main (F-GAM-01 à 03)."""

from dataclasses import replace
from datetime import date
from decimal import Decimal

import pytest

from app.domain.game_room import (
    Level,
    LevelSettings,
    Nature,
    _signed,
    adjusted_scenario,
    level_is_open,
    level_report,
    level_score,
    outcome_of,
    public_level_counts,
    rescaled_phases,
    total_score,
    unlocked_levels,
)
from app.domain.scenarios.debrief import Debrief, PhaseOutcome
from app.domain.scenarios.definition import HistoricalReplay, Phase
from app.domain.scenarios.game import ScenarioTrade
from floorlight_execution_model import OrderSide
from tests.domain.scenarios.test_scenarios import STILL, scenario

LEVEL = Level("la-bulle", 2, 4, "bulle", Nature.FICTIVE, 0.20)
NAMES = {"ACTIONS": "Panier d'actions", "OR": "Or"}


def debrief(total_return: float, drawdown: float) -> Debrief:
    return Debrief(
        final_value=Decimal(100000) * Decimal(str(1 + total_return)),
        total_return=total_return,
        max_drawdown=drawdown,
        reference_values=(),
        reference_return=-0.08,
        reference_drawdown=0.30,
        is_objective_met=True,
        phases=(
            PhaseOutcome("L'euphorie", "Tout monte.", 1, 2, {"ACTIONS": 0.25, "OR": -0.02}, 1.0),
            PhaseOutcome("L'éclatement", "Tout chute.", 3, 4, {"ACTIONS": -0.45, "OR": 0.03}, 1.5),
        ),
    )


def test_the_score_weighs_return_risk_adjusted_return_and_drawdown() -> None:
    # 1000 x 0,05 + 100 x 0,05 / 0,04 - 500 x 0,04 = 50 + 125 - 20
    assert level_score(0.05, 0.04) == 155
    # Sous 1 % de perte maximale, le rapport utilise 1 % : 100 + 1000 - 2,5 = 1097,5
    assert level_score(0.10, 0.005) == 1098


def test_a_level_is_passed_with_a_gain_inside_the_announced_constraint() -> None:
    assert outcome_of(debrief(0.05, 0.04), LEVEL).is_passed is True
    assert outcome_of(debrief(0.05, 0.04), LEVEL).score == 155
    too_deep = outcome_of(debrief(0.05, 0.25), LEVEL)
    assert (too_deep.is_passed, too_deep.score) == (False, 0)
    assert outcome_of(debrief(-0.01, 0.02), LEVEL).is_passed is False


def test_each_passed_level_opens_the_next_one_in_order() -> None:
    levels = [
        Level("a", 1, 1, "s", Nature.FICTIVE, 0.1),
        Level("b", 1, 2, "s", Nature.FICTIVE, 0.1),
        Level("c", 2, 3, "s", Nature.FICTIVE, 0.1),
    ]
    assert unlocked_levels(levels, set()) == {"a"}
    assert unlocked_levels(levels, {"a"}) == {"a", "b"}
    assert unlocked_levels(levels, {"a", "b"}) == {"a", "b", "c"}
    assert total_score({"a": 155, "b": 40}) == 195


def test_the_report_says_what_happened_and_what_could_have_been_better() -> None:
    # Valeurs aux séances 0 à 4 : +10 % pendant l'euphorie, puis -20 % pendant l'éclatement
    values = [Decimal(v) for v in ("100000", "105000", "110000", "95000", "88000")]
    trade = ScenarioTrade(
        session=3,
        asset="ACTIONS",
        side=OrderSide.SELL,
        requested=Decimal(100),
        quantity=Decimal(100),
        price=Decimal(90),
        notional=Decimal(9000),
        commission=Decimal("9"),
        spread_cost=Decimal("4.5"),
        impact_cost=Decimal("6.5"),
    )

    happened, better = level_report(debrief(-0.12, 0.2), values, [trade], LEVEL, NAMES)

    assert happened[0] == (
        "« L'euphorie » : Tout monte. Panier d'actions +25,0 %, Or -2,0 % ; votre portefeuille "
        "+10,0 %."
    )
    assert happened[-1] == "Vous finissez à -12,0 %, l'investisseur passif à -8,0 %."
    assert better[0].startswith("Pendant « L'éclatement », votre portefeuille a perdu 20,0 %")
    assert better[1].startswith("Pendant « L'euphorie », Panier d'actions a gagné 25,0 %")
    assert better[2] == (
        "Votre exécution a coûté 20,00 USD en frais et coûts d'exécution, soit 0,02 % du capital."
    )


def test_a_zero_change_has_no_sign() -> None:
    assert _signed(0.0) == "0,0 %"
    assert _signed(-0.0004) == "0,0 %"
    assert _signed(0.024) == "+2,4 %"
    assert _signed(-0.031) == "-3,1 %"


def phases_of(*sessions: int) -> tuple[Phase, ...]:
    return tuple(
        Phase(count, f"Phase {count}", "Nouvelle", {"A": STILL, "B": STILL}) for count in sessions
    )


def test_a_level_is_shortened_or_lengthened_phase_by_phase() -> None:
    # 8, 6, 6, 5 = 25 séances ramenées à 10 : parts 3,2 ; 2,4 ; 2,4 ; 2,0 → 3, 2, 2, 2 = 9,
    # puis une séance à la phase la plus en retard sur sa part (2,4 contre 2) → 3, 3, 2, 2
    assert [phase.sessions for phase in rescaled_phases(phases_of(8, 6, 6, 5), 10)] == [3, 3, 2, 2]
    # Allongées à 60 : 19,2 ; 14,4 ; 14,4 ; 12 → 19, 15, 14, 12
    assert [phase.sessions for phase in rescaled_phases(phases_of(8, 6, 6, 5), 60)] == [
        19,
        15,
        14,
        12,
    ]
    # Une phase ne dépasse jamais 30 séances : le reste va aux autres
    assert [phase.sessions for phase in rescaled_phases(phases_of(29, 1), 60)] == [30, 30]
    with pytest.raises(ValueError, match="2 à 60 séances"):
        rescaled_phases(phases_of(29, 1), 61)


def test_a_level_plays_its_own_capital_and_duration_but_never_stretches_a_real_crisis() -> None:
    level = replace(LEVEL, capital=Decimal(50_000), session_count=20)
    adjusted = adjusted_scenario(scenario(), level)
    assert adjusted.capital == Decimal(50_000)
    assert adjusted.session_count == 20
    assert [phase.moves for phase in adjusted.phases] == [
        phase.moves for phase in scenario().phases
    ]
    real = scenario(
        history=HistoricalReplay(date(2008, 9, 1), date(2008, 9, 15), {"A": "SPX", "B": "TLT"})
    )
    assert adjusted_scenario(real, level).session_count == real.session_count
    assert adjusted_scenario(real, level).capital == Decimal(50_000)


def test_who_sees_a_level_open() -> None:
    def is_open(
        level: Level = LEVEL,
        *,
        unlocked: frozenset[str] = frozenset(),
        access: dict[str, bool] | None = None,
        is_tester: bool = False,
        is_playable: bool = True,
    ) -> bool:
        return level_is_open(
            level,
            unlocked=set(unlocked),
            access=access or {},
            is_tester=is_tester,
            is_playable=is_playable,
        )

    disabled = replace(LEVEL, is_enabled=False)
    assert is_open(unlocked=frozenset({"la-bulle"})) is True
    assert is_open() is False
    # L'administrateur qui teste : tout est ouvert, même un niveau désactivé
    assert is_open(disabled, is_tester=True) is True
    # Un niveau désactivé est fermé à tous les joueurs, même ouvert pour l'un d'eux
    assert is_open(disabled, access={"la-bulle": True}) is False
    # Le choix de l'administrateur pour un joueur l'emporte sur l'ordre des réussites
    assert is_open(access={"la-bulle": True}) is True
    assert is_open(unlocked=frozenset({"la-bulle"}), access={"la-bulle": False}) is False
    # Un scénario archivé ferme le niveau, même pour l'administrateur
    assert is_open(is_tester=True, is_playable=False) is False


def test_the_settings_of_a_level_are_bounded() -> None:
    assert LevelSettings(True, 0.15, Decimal(100_000), 30).session_count == 30
    with pytest.raises(ValueError, match="perte autorisée"):
        LevelSettings(True, 0.6)
    with pytest.raises(ValueError, match="capital"):
        LevelSettings(True, 0.15, Decimal(500))
    with pytest.raises(ValueError, match="10 à 60 séances"):
        LevelSettings(True, 0.15, None, 61)


def test_the_public_counts_keep_only_the_levels_a_player_can_meet() -> None:
    levels = [
        Level("calme", 1, 1, "calme", Nature.FICTIVE, 0.15),
        Level("rumeur", 1, 2, "rumeur", Nature.SIMULATED, 0.15),
        Level("dette", 3, 3, "dette-2011", Nature.REAL, 0.25),
        # Désactivé par l'administrateur (EXT-49) : fermé à tous, non compté
        Level("ferme", 2, 4, "ferme", Nature.REAL, 0.25, is_enabled=False),
        # Son scénario est archivé : injouable, non compté
        Level("archive", 2, 5, "archive", Nature.FICTIVE, 0.25),
    ]

    counts = public_level_counts(levels, {"calme", "rumeur", "dette-2011", "ferme"})

    assert counts.levels == 3
    assert counts.chapters == 2
    assert counts.by_nature == {Nature.FICTIVE: 1, Nature.SIMULATED: 1, Nature.REAL: 1}


def test_no_playable_level_gives_zeros_for_every_nature() -> None:
    counts = public_level_counts([LEVEL], set())

    assert (counts.levels, counts.chapters) == (0, 0)
    assert set(counts.by_nature.values()) == {0}
