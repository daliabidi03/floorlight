"""La Salle des jeux (EXT-40, EXT-41), sur des exemples calculés à la main (F-GAM-01 à 03)."""

from decimal import Decimal

from app.domain.game_room import (
    Level,
    Nature,
    _signed,
    level_report,
    level_score,
    outcome_of,
    total_score,
    unlocked_levels,
)
from app.domain.scenarios.debrief import Debrief, PhaseOutcome
from app.domain.scenarios.game import ScenarioTrade
from floorlight_execution_model import OrderSide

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
