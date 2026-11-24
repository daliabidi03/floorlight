"""Montants en notation fixe (AUD-16) : exemples à la main."""

from decimal import Decimal

from app.domain.decimals import without_trailing_zeros


def test_a_round_amount_stays_in_fixed_notation() -> None:
    # Decimal("240.0000").normalize() vaut 2.4E+2 : c'était le bas de JPM du 23/04/2025
    assert str(without_trailing_zeros(Decimal("240.0000"))) == "240"
    assert str(without_trailing_zeros(Decimal("10000"))) == "10000"


def test_useless_zeros_after_the_point_go() -> None:
    assert str(without_trailing_zeros(Decimal("0.12500"))) == "0.125"
    assert str(without_trailing_zeros(Decimal("96.2610000000"))) == "96.261"
