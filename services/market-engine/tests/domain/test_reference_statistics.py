"""Données de départ d'un instrument (ADR-016 D2) : exemples calculés à la main."""

import math
from collections.abc import Sequence
from datetime import date, timedelta
from decimal import Decimal

import pytest

from app.domain.reference_statistics import (
    DailyBar,
    reference_statistics,
    tick_size_for,
)


def bars(closes: Sequence[float | None], volumes: Sequence[float | None]) -> list[DailyBar]:
    start = date(2026, 1, 5)
    return [
        DailyBar(start + timedelta(days=index), close, volume)
        for index, (close, volume) in enumerate(zip(closes, volumes, strict=True))
    ]


def test_last_close_average_volume_and_volatility_of_an_alternating_series() -> None:
    # 21 séances : 100, 101, 100, 101… rendements +1 % puis -0,990099 % en alternance
    closes = [100.0 if index % 2 == 0 else 101.0 for index in range(21)]
    volumes = [1_000.0] * 20 + [3_000.0]
    statistics = reference_statistics(bars(closes, volumes))

    assert statistics is not None
    assert statistics.last_close == 100.0
    assert statistics.last_day == date(2026, 1, 25)
    # Moyenne des 21 volumes : (20 fois 1 000 + 3 000) / 21 = 1 095,238…
    assert statistics.average_daily_volume == pytest.approx(23_000 / 21)
    # Rendements r1 = 0,01 et r2 = 100/101 - 1 = -0,00990099, dix fois chacun ; moyenne
    # m = 0,00004950 ; écart-type sans biais √(Σ(r - m)² / 19), fois √252
    up, down = 0.01, 100 / 101 - 1
    mean = (up + down) / 2
    deviation = math.sqrt((10 * (up - mean) ** 2 + 10 * (down - mean) ** 2) / 19)
    assert statistics.volatility == pytest.approx(deviation * math.sqrt(252))
    assert statistics.volatility == pytest.approx(0.1621, abs=1e-4)


def test_missing_days_are_ignored_and_a_short_series_has_no_volatility() -> None:
    statistics = reference_statistics(bars([10.0, None, 12.0], [None, 500.0, 0.0]))

    assert statistics is not None
    assert statistics.last_close == 12.0
    assert statistics.sessions == 2
    assert statistics.volatility is None
    # Aucun volume positif sur une séance qui a une clôture
    assert statistics.average_daily_volume == 0.0


def test_no_close_at_all_gives_nothing() -> None:
    assert reference_statistics(bars([None, None], [100.0, 100.0])) is None


@pytest.mark.parametrize(
    ("price", "market_tick", "expected"),
    [
        # 38 fois 0,0005 = 0,019 → 10⁻² : le pas de la place
        ("38", "0.01", "0.01"),
        # 0,80 fois 0,0005 = 0,0004 → 10⁻⁴
        ("0.80", "0.01", "0.0001"),
        # 3 000 yens : 1,5 → 10⁰ = 1, la place (0,1) est plus fine et l'emporte
        ("3000", "0.1", "0.1"),
        # 534 USD : 0,267 → 10⁻¹, mais la place impose 0,01
        ("534", "0.01", "0.01"),
    ],
)
def test_tick_size_is_the_market_tick_or_finer_for_a_low_price(
    price: str, market_tick: str, expected: str
) -> None:
    assert tick_size_for(Decimal(price), Decimal(market_tick)) == Decimal(expected)


def test_tick_size_needs_a_positive_price() -> None:
    with pytest.raises(ValueError, match="positif"):
        tick_size_for(Decimal(0), Decimal("0.01"))
