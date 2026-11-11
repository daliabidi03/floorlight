"""Carnet d'ordres implicite (EXT-75, F-TRD-14) : il montre ce que le modèle exécuterait."""

from decimal import Decimal

import pytest
from hypothesis import given
from hypothesis import strategies as st

from floorlight_execution_model.costs import market_impact
from floorlight_execution_model.order_book import implied_book, quantity_up_to
from floorlight_execution_model.parameters import ExecutionParameters

VOLUME = Decimal(1_000_000)
VOLATILITY = Decimal("0.252")
TICK = Decimal("0.01")
LOT = Decimal(1)


def parameters(spread_bps: str = "5", coefficient: str = "0.5") -> ExecutionParameters:
    return ExecutionParameters(
        spread_bps=Decimal(spread_bps),
        commission_bps=Decimal(10),
        impact_coefficient=Decimal(coefficient),
        max_participation=Decimal("0.05"),
        default_annual_volatility=Decimal("0.25"),
        default_daily_volume=VOLUME,
    )


def test_the_hand_example_of_the_formula_sheet() -> None:
    # Prix 100, fourchette de 5 pb : bid 99,975, ask 100,025 ; un niveau tous les 2 pas (0,02)
    book = implied_book(Decimal(100), parameters(), VOLATILITY, VOLUME, TICK, LOT, levels=4)

    assert (book.bid, book.ask) == (Decimal("99.975"), Decimal("100.025"))
    assert [level.price for level in book.asks] == [
        Decimal("100.03"),
        Decimal("100.05"),
        Decimal("100.07"),
        Decimal("100.09"),
    ]
    # Jusqu'à 100,05 : 1 000 000 * (0,000 249 94 / (0,5 * 0,015 874 5))² = 991,6 → 991 actions
    assert [level.cumulative for level in book.asks] == [39, 991, 3212, 6702]
    assert [level.quantity for level in book.asks] == [39, 952, 2221, 3490]
    assert [level.price for level in book.bids][:2] == [Decimal("99.97"), Decimal("99.95")]
    assert book.bids[1].cumulative == 992


def test_the_quantity_is_the_inverse_of_the_impact() -> None:
    quantity = quantity_up_to(Decimal("0.001"), VOLUME, VOLATILITY, Decimal("0.5"))

    assert market_impact(quantity, VOLUME, VOLATILITY, Decimal("0.5")) == pytest.approx(
        Decimal("0.001")
    )


@given(
    price=st.decimals(min_value=Decimal(1), max_value=Decimal(5000), places=2),
    spread=st.sampled_from(["1", "5", "20"]),
)
def test_each_level_holds_what_the_model_would_fill_up_to_its_price(
    price: Decimal, spread: str
) -> None:
    book = implied_book(price, parameters(spread), VOLATILITY, VOLUME, TICK, LOT)

    for level in book.asks:
        distance = level.price / book.ask - 1
        # Le total du niveau ne glisse pas au-delà de son prix ; un lot de plus le dépasserait
        assert market_impact(level.cumulative, VOLUME, VOLATILITY, Decimal("0.5")) <= distance
        assert market_impact(level.cumulative + LOT, VOLUME, VOLATILITY, Decimal("0.5")) > distance
    assert all(level.price < book.bid for level in book.bids[1:])
    assert all(level.quantity > 0 for level in (*book.bids, *book.asks))


def test_without_impact_the_book_only_shows_the_spread() -> None:
    book = implied_book(Decimal(100), parameters(coefficient="0"), VOLATILITY, VOLUME, TICK, LOT)

    assert (book.bids, book.asks) == ((), ())
    assert book.ask > book.bid


def test_a_price_without_tick_is_refused() -> None:
    with pytest.raises(ValueError):
        implied_book(Decimal(100), parameters(), VOLATILITY, VOLUME, Decimal(0), LOT)
