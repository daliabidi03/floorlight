"""Les formules du tarif, calculées à la main (F-ACT-02 à 06)."""

from decimal import Decimal

import numpy as np
import pytest

from app.domain.pricing import (
    commercial_premium,
    coverage_factor,
    lorenz_curve,
    premium_sentence,
    relative_spread,
    to_money,
)


def test_money_is_rounded_to_the_even_cent() -> None:
    assert to_money(Decimal("2.345")) == Decimal("2.34")
    assert to_money(Decimal("2.355")) == Decimal("2.36")


def test_loadings_are_shares_of_the_price_not_of_the_pure_premium() -> None:
    """Prime pure 70, frais 25 %, bénéfice 5 % : 70 / 0,70 = 100, dont 25 + 5 + 70."""
    assert commercial_premium(Decimal("70.00"), Decimal("0.25"), Decimal("0.05")) == Decimal(
        "100.00"
    )


def test_without_deductible_nor_limit_everything_is_covered() -> None:
    costs = np.array([100.0, 300.0])

    assert coverage_factor(costs, np.ones(2), 0.0, None) == pytest.approx(1.0)


def test_a_deductible_by_hand() -> None:
    """Sinistres de 100 et 300, franchise 150 : 0 et 150 payés, soit 75 sur 200 en moyenne."""
    costs = np.array([100.0, 300.0])

    assert coverage_factor(costs, np.ones(2), 150.0, None) == pytest.approx(0.375)


def test_a_limit_by_hand() -> None:
    """Plafond 200 : 100 et 200 payés, soit 150 sur 200 en moyenne."""
    costs = np.array([100.0, 300.0])

    assert coverage_factor(costs, np.ones(2), 0.0, 200.0) == pytest.approx(0.75)


def test_a_deductible_and_a_limit_together_by_hand() -> None:
    """Franchise 50, plafond 200 : 50 et 150 payés, soit 100 sur 200 en moyenne."""
    costs = np.array([100.0, 300.0])

    assert coverage_factor(costs, np.ones(2), 50.0, 200.0) == pytest.approx(0.5)


def test_claims_count_by_their_weight() -> None:
    """Trois sinistres de 100, un de 500 : moyenne 200 ; franchise 100 : 100 payés en moyenne."""
    costs = np.array([100.0, 500.0])

    assert coverage_factor(costs, np.array([3.0, 1.0]), 100.0, None) == pytest.approx(0.5)


def test_the_gini_by_hand() -> None:
    """Deux contrats égaux, un seul sinistré et bien classé : l'aire vaut 1/4, le Gini 1/2."""
    curve = lorenz_curve(
        np.array([0.0, 10.0]), np.array([1.0, 2.0]), np.array([1.0, 1.0]), points=3
    )

    assert curve.claim_shares == pytest.approx([0.0, 0.0, 1.0])
    assert curve.gini() == pytest.approx(0.5)


def test_a_tariff_that_ranks_backwards_has_a_negative_gini() -> None:
    curve = lorenz_curve(
        np.array([0.0, 10.0]), np.array([2.0, 1.0]), np.array([1.0, 1.0]), points=3
    )

    assert curve.gini() == pytest.approx(-0.5)


def test_the_spread_by_hand() -> None:
    """Cinq réapprentissages de 80 à 120, interpolés : p10 84, p90 116, médiane 100.

    Moitié de l'écart : (116 - 84) / 2 = 16, soit 16 % de la médiane.
    """
    predictions = np.array([[80.0], [90.0], [100.0], [110.0], [120.0]])

    assert relative_spread(predictions) == pytest.approx(0.16)


def test_the_sentence_names_the_heaviest_factor() -> None:
    sentence = premium_sentence(200.0, 150.0, [("Bonus-malus", 40.0), ("Zone", -5.0)])

    assert sentence == (
        "La prime pure est 50,00 EUR au-dessus de la moyenne du portefeuille : "
        "le facteur principal est bonus-malus (+40,00 EUR)."
    )


def test_the_sentence_says_when_the_premium_is_below_average() -> None:
    sentence = premium_sentence(100.0, 150.0, [("Zone", -50.0)])

    assert sentence.startswith("La prime pure est 50,00 EUR en dessous")
    assert sentence.endswith("zone (-50,00 EUR).")
