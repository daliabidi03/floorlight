"""Indicateurs techniques (F-ANA-01 à F-ANA-05) : exemples calculés à la main, puis propriétés."""

import pytest
from hypothesis import given
from hypothesis import strategies as st

from app.domain.indicators import atr, bollinger, ema, macd, rsi, sma, true_ranges

CLOSES = [10.0, 11.0, 12.0, 11.0, 13.0, 12.0]


def rounded(series: list[float | None], digits: int = 4) -> list[float | None]:
    return [None if value is None else round(value, digits) for value in series]


class TestMovingAverages:
    def test_simple_average_of_the_last_values(self) -> None:
        # (10 + 11 + 12) / 3 = 11 ; (11 + 12 + 11) / 3 = 11,3333 ; (12 + 11 + 13) / 3 = 12
        assert rounded(sma(CLOSES, 3)) == [None, None, 11.0, 11.3333, 12.0, 12.0]

    def test_exponential_average_starts_from_the_simple_one(self) -> None:
        # alpha = 2 / (3 + 1) = 0,5 ; départ = SMA(10, 11, 12) = 11
        # 0,5 x 11 + 0,5 x 11 = 11 ; 0,5 x 13 + 0,5 x 11 = 12 ; 0,5 x 12 + 0,5 x 12 = 12
        assert rounded(ema(CLOSES, 3)) == [None, None, 11.0, 11.0, 12.0, 12.0]

    def test_too_few_values_give_no_average(self) -> None:
        assert sma([1.0, 2.0], 3) == [None, None]
        assert ema([1.0, 2.0], 3) == [None, None]


class TestRelativeStrengthIndex:
    def test_wilder_rsi_computed_by_hand(self) -> None:
        # Variations : +1, +1, -1, +2, -1. Moyennes des 3 premières : hausses 2/3, baisses 1/3
        # RS = 2 → RSI = 100 - 100/3 = 66,667. Puis (lissage de Wilder, alpha = 1/3) :
        # hausses (2/3 x 2 + 2) / 3 = 1,1111 ; baisses (1/3 x 2 + 0) / 3 = 0,2222 → RS = 5 → 83,333
        # hausses (1,1111 x 2 + 0) / 3 = 0,7407 ; baisses (0,2222 x 2 + 1) / 3 = 0,4815 → 60,606
        assert rounded(rsi(CLOSES, 3), 3) == [None, None, None, 66.667, 83.333, 60.606]

    def test_without_any_fall_the_rsi_is_100(self) -> None:
        assert rsi([1.0, 2.0, 3.0, 4.0, 5.0], 3)[-1] == 100.0


class TestMacd:
    def test_macd_signal_and_histogram_computed_by_hand(self) -> None:
        # EMA 2 (alpha = 2/3) : 10,5 ; 11,5 ; 11,1667 ; 12,3889 ; 12,1296
        # EMA 3 (alpha = 1/2) :        11   ; 11      ; 12      ; 12
        # MACD = EMA 2 - EMA 3 : 0,5 ; 0,1667 ; 0,3889 ; 0,1296
        # Signal = EMA 2 de la MACD : (0,5 + 0,1667) / 2 = 0,3333 ; 0,3704 ; 0,2099
        result = macd(CLOSES, fast=2, slow=3, signal_period=2)

        assert rounded(result.line) == [None, None, 0.5, 0.1667, 0.3889, 0.1296]
        assert rounded(result.signal) == [None, None, None, 0.3333, 0.3704, 0.2099]
        assert rounded(result.histogram)[-1] == pytest.approx(-0.0802, abs=1e-4)


class TestBollinger:
    def test_bands_are_two_population_deviations_around_the_average(self) -> None:
        # 10, 11, 12 : moyenne 11, écart-type de la population √(2/3) = 0,8165
        # haute 11 + 2 x 0,8165 = 12,633 ; basse 11 - 2 x 0,8165 = 9,367
        bands = bollinger(CLOSES, period=3, width=2.0)

        assert rounded(bands.middle, 3)[2] == 11.0
        assert rounded(bands.upper, 3)[2] == 12.633
        assert rounded(bands.lower, 3)[2] == 9.367


HIGHS = [11.0, 12.0, 13.0, 12.5, 14.0]
LOWS = [9.0, 10.0, 11.0, 10.5, 11.0]
DAY_CLOSES = [10.0, 11.0, 12.0, 11.0, 13.0]


class TestAverageTrueRange:
    def test_true_range_includes_gaps_from_the_previous_close(self) -> None:
        # Jour 4 : H - B = 3 ; |14 - 11| = 3 ; |11 - 11| = 0 → 3
        assert true_ranges(HIGHS, LOWS, DAY_CLOSES) == [2.0, 2.0, 2.0, 2.0, 3.0]

    def test_wilder_average_of_true_ranges(self) -> None:
        # (2 + 2 + 2) / 3 = 2 ; (2 x 2 + 2) / 3 = 2 ; (2 x 2 + 3) / 3 = 2,3333
        assert rounded(atr(HIGHS, LOWS, DAY_CLOSES, 3)) == [
            None,
            None,
            2.0,
            2.0,
            2.3333,
        ]


prices = st.lists(st.floats(min_value=1.0, max_value=1_000.0), min_size=30, max_size=120)


@given(prices)
def test_the_rsi_stays_between_0_and_100(closes: list[float]) -> None:
    assert all(0.0 <= value <= 100.0 for value in rsi(closes, 14) if value is not None)


@given(prices)
def test_bollinger_bands_surround_their_average(closes: list[float]) -> None:
    bands = bollinger(closes, 20, 2.0)
    for upper, middle, lower in zip(bands.upper, bands.middle, bands.lower, strict=True):
        if middle is not None and upper is not None and lower is not None:
            assert lower <= middle + 1e-9 and middle <= upper + 1e-9


@given(st.floats(min_value=1.0, max_value=1_000.0), st.integers(min_value=2, max_value=20))
def test_the_averages_of_a_constant_price_are_that_price(price: float, period: int) -> None:
    constant = [price] * 40
    assert sma(constant, period)[-1] == pytest.approx(price)
    assert ema(constant, period)[-1] == pytest.approx(price)
