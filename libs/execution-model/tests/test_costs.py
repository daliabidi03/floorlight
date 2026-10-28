"""Coûts d'une exécution : exemples calculés à la main (docs/formules.md, F-TRD-04 à 07)."""

from decimal import Decimal

import pytest

from floorlight_execution_model.costs import (
    bid_and_ask,
    commission,
    daily_volatility,
    fillable_quantity,
    market_impact,
    round_to_tick_against_trader,
)
from floorlight_execution_model.orders import OrderSide


def test_the_spread_is_split_on_both_sides_of_the_last_price() -> None:
    # 250 USD, fourchette de 5 points de base : ± 0,0625 USD
    bid, ask = bid_and_ask(Decimal("250.00"), Decimal(5))

    assert bid == Decimal("249.9375")
    assert ask == Decimal("250.0625")


def test_a_day_of_volatility_is_the_annual_volatility_over_the_root_of_252() -> None:
    # 0,24 / √252 = 0,24 / 15,874 507 866 = 0,015 118 579
    assert daily_volatility(Decimal("0.24")) == pytest.approx(
        Decimal("0.015118579"), abs=Decimal("1e-9")
    )


def test_the_impact_grows_with_the_square_root_of_the_size() -> None:
    # 0,5 * 0,015 118 579 * √(400 / 41 000 000)
    # = 0,5 * 0,015 118 579 * 0,003 123 475 = 0,000 023 611
    small = market_impact(Decimal(400), Decimal(41_000_000), Decimal("0.24"), Decimal("0.5"))
    # Quatre fois plus gros : deux fois plus d'impact
    four_times = market_impact(Decimal(1600), Decimal(41_000_000), Decimal("0.24"), Decimal("0.5"))

    assert small == pytest.approx(Decimal("0.000023611"), abs=Decimal("1e-9"))
    assert four_times == pytest.approx(2 * small, rel=Decimal("1e-12"))


def test_the_impact_is_capped_at_five_percent() -> None:
    assert market_impact(
        Decimal(1_000_000), Decimal(1_000), Decimal("0.80"), Decimal(1)
    ) == Decimal("0.05")


def test_prices_are_rounded_to_the_tick_against_the_trader() -> None:
    # 250,068 4 : 250,07 à l'achat, 250,06 à la vente
    assert round_to_tick_against_trader(
        Decimal("250.0684"), Decimal("0.01"), OrderSide.BUY
    ) == Decimal("250.07")
    assert round_to_tick_against_trader(
        Decimal("250.0684"), Decimal("0.01"), OrderSide.SELL
    ) == Decimal("250.06")
    # Jamais sous un pas
    assert round_to_tick_against_trader(
        Decimal("0.004"), Decimal("0.01"), OrderSide.SELL
    ) == Decimal("0.01")


def test_the_commission_is_a_share_of_the_amount() -> None:
    # 10 points de base de 100 028 USD = 100,028 USD
    assert commission(Decimal("100028"), Decimal(10)) == Decimal("100.028")


def test_one_pass_executes_at_most_a_share_of_the_daily_volume_in_whole_lots() -> None:
    # 5 % de 20 000 = 1 000 ; 5 % de 30 000 lots de 1 000 = 1 500 → 1 lot de 1 000
    assert fillable_quantity(Decimal(3000), Decimal(20_000), Decimal("0.05"), Decimal(1)) == 1000
    assert fillable_quantity(Decimal(500), Decimal(20_000), Decimal("0.05"), Decimal(1)) == 500
    assert fillable_quantity(
        Decimal(5000), Decimal(30_000), Decimal("0.05"), Decimal(1000)
    ) == Decimal(1000)


def test_a_very_illiquid_instrument_still_executes_one_lot_per_pass() -> None:
    assert fillable_quantity(Decimal(10), Decimal(5), Decimal("0.05"), Decimal(1)) == 1
