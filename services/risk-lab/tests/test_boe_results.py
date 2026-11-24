"""Les sept banques du stress test 2025 de la Banque d'Angleterre (EXT-184), telles que publiées."""

import pytest

from app.domain.supervisory_results import Authority, MinimumOrigin, peer_position
from app.services.supervisory_catalogue import SUPERVISORY_SOURCES, results_of


def test_the_seven_banks_of_the_exercise_are_read_as_published() -> None:
    results = {result.bank_name: result for result in results_of(Authority.BOE)}

    assert sorted(results) == [
        "Barclays",
        "HSBC",
        "Lloyds Banking Group",
        "NatWest Group",
        "Nationwide",
        "Santander UK",
        "Standard Chartered",
    ]
    barclays = results["Barclays"]
    # Tableau A2.1, p. 146 : 13,5 % au départ, 9,3 % au plus bas après mesures de gestion
    # Deux assertions : mypy refuse un tuple de float comparé à un tuple de pytest.approx (AUD-06)
    assert barclays.cet1_start == pytest.approx(0.135)
    assert barclays.cet1_min == pytest.approx(0.093)
    # 13,5 - 9,3 = 4,2 points, calculé à la main
    assert barclays.depletion == pytest.approx(4.2)
    assert barclays.minimum_origin is MinimumOrigin.PUBLISHED
    # La fin du scénario n'est pas publiée : elle reste vide, jamais devinée
    assert all(result.cet1_end is None for result in results.values())
    assert all(result.country == "GB" for result in results.values())


def test_a_bank_is_placed_among_the_seven_british_banks() -> None:
    # Baisses publiées : 4,2 ; 3,0 ; 3,3 ; 5,0 ; 2,5 ; 4,5 ; 4,4 points. Médiane : 4,2
    position = peer_position(4.3, results_of(Authority.BOE))

    assert position.banks == 7
    assert position.median_depletion == pytest.approx(4.2)


def test_the_source_says_where_each_figure_is_and_what_is_left_to_confirm() -> None:
    source = SUPERVISORY_SOURCES[Authority.BOE]

    assert "p. 146" in source.measure
    assert "à confirmer" in source.licence
