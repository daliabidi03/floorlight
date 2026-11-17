"""Capital garanti et reverse convertible, décomposés et valorisés (EXT-145, F-OPT-10 et 11)."""

import math

import pytest

from app.domain.options.black_scholes import MarketInputs
from app.domain.options.structured_products import capital_protected, reverse_convertible

# Le cas classique de Hull : S = K = 100, r = 5 %, volatilité 20 %, un an ; call 10,4506, put 5,5735
HULL = MarketInputs(spot=100.0, years=1.0, rate=0.05, volatility=0.20)


def test_capital_protected_by_hand() -> None:
    # Zéro-coupon : 1 000 x e^-0,05 = 951,23 ; reste 48,77 ; 10 calls à 10,4506 coûteraient 104,51
    # Participation : 48,77 / 104,506 = 46,67 %
    product = capital_protected(1_000.0, HULL)

    assert product.bond_price == pytest.approx(951.229, abs=0.001)
    assert product.option_price == pytest.approx(10.4506, abs=1e-4)
    assert product.participation == pytest.approx(0.46668, abs=1e-4)
    payoff = {point.move: point.product for point in product.payoff}
    # Le capital revient quoi qu'il arrive ; +20 % rend 1 000 + 46,67 % x 200
    assert payoff[-0.4] == pytest.approx(1_000.0)
    assert payoff[0.2] == pytest.approx(1_000 + 0.46668 * 200, abs=0.05)


def test_the_issuer_margin_reduces_the_participation() -> None:
    assert capital_protected(1_000.0, HULL, issuer_margin=10.0).participation == pytest.approx(
        (1_000 - 1_000 * math.exp(-0.05) - 10) / 104.506, abs=1e-4
    )


def test_reverse_convertible_by_hand() -> None:
    # Coupon : (1 000 + 10 x 5,5735) x e^0,05 - 1 000 = 109,86
    product = reverse_convertible(1_000.0, HULL)

    assert product.option_price == pytest.approx(5.5735, abs=1e-4)
    assert product.coupon == pytest.approx(109.86, abs=0.01)
    payoff = {point.move: point.product for point in product.payoff}
    # Au-dessus du cours de départ : nominal + coupon ; en dessous : 10 actions + coupon
    assert payoff[0.2] == pytest.approx(1_000 + 109.86, abs=0.01)
    assert payoff[-0.2] == pytest.approx(10 * 80 + 109.86, abs=0.01)


def test_a_reverse_convertible_loses_capital_when_the_share_falls_enough() -> None:
    product = reverse_convertible(1_000.0, HULL)
    worst = min(product.payoff, key=lambda point: point.move)

    assert worst.product < product.notional
