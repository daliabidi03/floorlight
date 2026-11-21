"""Expliquer un stress test : Shapley exact sur la chaîne (F-ST-16 à 18)."""

import pytest

from app.domain.bank_panel import Bank
from app.domain.stress_attribution import (
    Contribution,
    ProfileFactor,
    drivers_answer,
    explain_bank,
    explain_gap,
    gap_answer,
    gap_contributions,
    loss_channels,
    scaled_to,
    shapley_values,
    shock_contributions,
    solvency_change,
    with_shares,
)
from app.domain.stress_chain import CreditSensitivity, project
from app.domain.stress_scenarios import NO_SHOCK, SIMULTANEOUS_SHOCKS
from app.services.bank_catalogue import load_catalogue

SENSITIVITY = CreditSensitivity(gdp_growth=-0.009, unemployment=0.075, policy_rate=0.0)
ISLAMIC = "ISLAMIC-SECTOR"
CONVENTIONAL = "CONVENTIONAL-SECTOR"


def bank(code: str) -> Bank:
    found = load_catalogue().find(code)
    assert found is not None
    return found


def test_two_players_by_hand() -> None:
    """v(a) = 1, v(b) = 2, v(ab) = 4 : a vaut (1 + 2) / 2 = 1,5 et b vaut (2 + 3) / 2 = 2,5."""
    worth = {
        frozenset(): 0.0,
        frozenset("a"): 1.0,
        frozenset("b"): 2.0,
        frozenset("ab"): 4.0,
    }

    shares = shapley_values(["a", "b"], worth.__getitem__)

    assert shares == pytest.approx({"a": 1.5, "b": 2.5})


def test_the_glove_game_by_hand() -> None:
    """Le jeu des gants, résultat classique : 2/3 pour le gant gauche, 1/6 pour chaque droit."""

    def pairs(members: frozenset[str]) -> float:
        return 1.0 if "left" in members and members & {"right1", "right2"} else 0.0

    shares = shapley_values(["left", "right1", "right2"], pairs)

    assert shares == pytest.approx({"left": 2 / 3, "right1": 1 / 6, "right2": 1 / 6})


def test_nobody_means_no_share() -> None:
    assert shapley_values([], lambda _: 0.0) == {}


@pytest.mark.parametrize("code", [ISLAMIC, CONVENTIONAL])
def test_the_shocks_add_up_to_the_lost_solvency(code: str) -> None:
    lost = solvency_change(project(bank(code), SIMULTANEOUS_SHOCKS, SENSITIVITY))

    shares = shock_contributions(bank(code), SIMULTANEOUS_SHOCKS, SENSITIVITY)

    assert lost < 0
    assert sum(item.points for item in shares) == pytest.approx(lost)


def test_a_scenario_without_shock_has_nothing_to_explain() -> None:
    explanation = explain_bank(bank(ISLAMIC), NO_SHOCK, SENSITIVITY)

    assert explanation.contributions == []
    assert explanation.solvency_points == pytest.approx(0.0)
    assert explanation.drivers_answer == (
        "Ce scénario ne fait pas baisser la solvabilité de cette banque."
    )
    assert explanation.channels_answer == "Ce scénario ne cause aucune perte à cette banque."


def test_changing_the_size_of_a_bank_changes_none_of_its_ratios() -> None:
    original = bank(ISLAMIC)
    halved = scaled_to(original, original.profile.total_assets / 2)

    assert solvency_change(project(halved, SIMULTANEOUS_SHOCKS, SENSITIVITY)) == pytest.approx(
        solvency_change(project(original, SIMULTANEOUS_SHOCKS, SENSITIVITY))
    )


def test_the_factors_add_up_to_the_gap_between_two_banks() -> None:
    first, second = bank(CONVENTIONAL), bank(ISLAMIC)
    first_change = solvency_change(project(first, SIMULTANEOUS_SHOCKS, SENSITIVITY))
    second_change = solvency_change(project(second, SIMULTANEOUS_SHOCKS, SENSITIVITY))

    shares = gap_contributions(first, second, SIMULTANEOUS_SHOCKS, SENSITIVITY)

    assert sum(item.points for item in shares) == pytest.approx(second_change - first_change)


def test_the_business_model_counts_only_between_two_types_of_bank() -> None:
    same_type = gap_contributions(
        bank("ISLAMIC-A"), bank("ISLAMIC-B"), SIMULTANEOUS_SHOCKS, SENSITIVITY
    )
    two_types = gap_contributions(
        bank(CONVENTIONAL), bank(ISLAMIC), SIMULTANEOUS_SHOCKS, SENSITIVITY
    )

    assert ProfileFactor.BUSINESS_MODEL.value not in [item.code for item in same_type]
    assert ProfileFactor.BUSINESS_MODEL.value in [item.code for item in two_types]


def test_two_identical_banks_have_no_gap() -> None:
    gap = explain_gap(bank(ISLAMIC), bank(ISLAMIC), SIMULTANEOUS_SHOCKS, SENSITIVITY)

    assert all(item.points == pytest.approx(0.0) for item in gap.contributions)
    assert gap.answer == "Les deux banques perdent autant de solvabilité sous ce scénario."


def test_the_channels_add_up_to_the_fall_of_equity() -> None:
    projection = project(bank(CONVENTIONAL), SIMULTANEOUS_SHOCKS, SENSITIVITY)
    fall = projection.bank.profile.equity - projection.years[-1].equity

    channels = loss_channels(projection)

    assert sum(channel.amount for channel in channels) == pytest.approx(fall)
    assert channels[0].amount >= channels[-1].amount


def test_the_answer_says_which_share_of_the_fall_the_heaviest_shock_explains() -> None:
    shares = with_shares([Contribution("A", "Récession", -3.0), Contribution("B", "Taux", -1.0)])

    assert (
        drivers_answer(-4.0, shares)
        == "Le choc « récession » explique 75\u202f% de la baisse de solvabilité : "
        "3,0 points sur les 4,0 perdus."
    )


def test_the_shares_of_the_fall_make_100_percent_even_with_a_shock_that_helps() -> None:
    # Baisses de 3 et 1 point, remontée de 0,5 : 3 / 4 = 75 %, 1 / 4 = 25 %, rien pour la remontée
    shares = with_shares(
        [
            Contribution("A", "Récession", -3.0),
            Contribution("B", "Taux", -1.0),
            Contribution("C", "Marchés", 0.5),
        ]
    )

    assert [item.share_of_fall for item in shares] == [75.0, 25.0, None]


def test_a_shock_that_does_not_lower_the_ratio_has_no_share() -> None:
    assert with_shares([Contribution("A", "Taux", 0.2)])[0].share_of_fall is None


def test_the_answer_on_two_banks_goes_with_the_sign_of_the_gap() -> None:
    shares = [Contribution("A", "Titres", -3.0), Contribution("B", "Capital", 1.0)]

    assert gap_answer("Banque A", "Banque B", -2.0, shares) == (
        "Écart de 2,0 points en défaveur de Banque B, d'abord par : titres."
    )
    assert gap_answer("Banque A", "Banque B", 2.0, shares) == (
        "Écart de 2,0 points en défaveur de Banque A, d'abord par : capital."
    )


def test_under_two_points_the_answer_says_point_in_the_singular() -> None:
    shares = with_shares([Contribution("A", "Chômage", -1.5), Contribution("B", "Taux", -0.9)])

    assert drivers_answer(-2.4, shares).endswith(": 1,5 point sur les 2,4 perdus.")


def test_the_shock_contributions_add_up_to_the_explained_change() -> None:
    # Efficacité de Shapley (EXT-224) : la somme des contributions redonne la variation expliquée
    explanation = explain_bank(bank(CONVENTIONAL), SIMULTANEOUS_SHOCKS, SENSITIVITY)

    assert explanation.solvency_points < 0
    assert sum(item.points for item in explanation.contributions) == pytest.approx(
        explanation.solvency_points
    )


def test_the_channel_shares_make_100_percent_of_the_losses() -> None:
    # Le donut de l'écran (EXT-220) : les parts des canaux en perte font 100 %, un canal en gain
    # n'a pas de part, et pertes moins gains redonnent la baisse des fonds propres
    projection = project(bank(ISLAMIC), SIMULTANEOUS_SHOCKS, SENSITIVITY)
    fall = projection.bank.profile.equity - projection.years[-1].equity

    channels = loss_channels(projection)
    losses = [channel for channel in channels if channel.amount > 0]
    gains = [channel for channel in channels if channel.amount <= 0]

    assert sum(channel.share for channel in losses) == pytest.approx(1.0)
    assert all(channel.share == 0.0 for channel in gains)
    assert sum(channel.amount for channel in losses) + sum(
        channel.amount for channel in gains
    ) == pytest.approx(fall)
