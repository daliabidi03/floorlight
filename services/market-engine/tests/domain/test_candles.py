"""Bougies : périodes, journée de bourse par place, agrégation, regroupement en semaines et mois."""

from datetime import UTC, datetime, time
from decimal import Decimal
from zoneinfo import ZoneInfo

import pytest

from app.domain.candles import (
    Candle,
    CandleAggregator,
    Timeframe,
    aggregate_daily,
    bucket_start,
    trading_date,
)

NEW_YORK = ZoneInfo("America/New_York")
CHICAGO = ZoneInfo("America/Chicago")
FIVE_PM = time(17)


def utc(day: int, hour: int, minute: int = 0, second: int = 0, month: int = 10) -> datetime:
    return datetime(2026, month, day, hour, minute, second, tzinfo=UTC)


@pytest.mark.parametrize(
    ("timeframe", "expected"),
    [
        (Timeframe.M1, utc(27, 14, 37)),
        (Timeframe.M5, utc(27, 14, 35)),
        (Timeframe.H1, utc(27, 14)),
    ],
)
def test_intraday_candles_are_aligned_on_utc(timeframe: Timeframe, expected: datetime) -> None:
    assert bucket_start(utc(27, 14, 37, 42), timeframe, NEW_YORK) == expected


def test_a_stock_trading_day_is_the_local_date() -> None:
    # 20:30 UTC = 16:30 à New York : journée du 27/10
    assert trading_date(utc(27, 20, 30), NEW_YORK) == datetime(2026, 10, 27).date()
    assert bucket_start(utc(27, 20, 30), Timeframe.D1, NEW_YORK) == utc(27, 0)


def test_the_forex_day_rolls_over_at_five_pm_in_new_york() -> None:
    # 20:30 UTC = 16:30 (journée du 27) ; 21:30 UTC = 17:30 : déjà la journée du 28
    assert trading_date(utc(27, 20, 30), NEW_YORK, FIVE_PM).day == 27
    assert trading_date(utc(27, 21, 30), NEW_YORK, FIVE_PM).day == 28


def test_sunday_evening_on_cme_counts_for_monday() -> None:
    # Dimanche 25/10 22:30 UTC = 17:30 à Chicago : journée de lundi 26/10
    assert bucket_start(utc(25, 22, 30), Timeframe.D1, CHICAGO, FIVE_PM) == utc(26, 0)


def test_weeks_and_months_are_computed_from_daily_candles() -> None:
    def daily(day: int, open_: str, high: str, low: str, close: str, volume: int) -> Candle:
        return Candle(
            utc(day, 0), Decimal(open_), Decimal(high), Decimal(low), Decimal(close), volume
        )

    # Vendredi 23/10, lundi 26/10, mardi 27/10 : deux semaines, un mois.
    days = [
        daily(23, "90.00", "91.00", "89.50", "90.80", 100),
        daily(26, "90.80", "92.00", "90.10", "91.50", 200),
        daily(27, "91.50", "91.90", "90.70", "91.18", 300),
    ]

    weeks = aggregate_daily(days, Timeframe.W1)
    months = aggregate_daily(days, Timeframe.MN1)

    assert weeks == [
        Candle(
            utc(19, 0), Decimal("90.00"), Decimal("91.00"), Decimal("89.50"), Decimal("90.80"), 100
        ),
        Candle(
            utc(26, 0), Decimal("90.80"), Decimal("92.00"), Decimal("90.10"), Decimal("91.18"), 500
        ),
    ]
    assert months == [
        Candle(
            utc(1, 0), Decimal("90.00"), Decimal("92.00"), Decimal("89.50"), Decimal("91.18"), 600
        )
    ]
    with pytest.raises(ValueError, match="W1 et MN1"):
        aggregate_daily(days, Timeframe.H1)


class TestAggregator:
    def test_prices_of_a_minute_make_one_candle(self) -> None:
        aggregator = CandleAggregator()
        for second, price, volume in [
            (1, "91.20", 10),
            (20, "91.40", 5),
            (40, "91.10", 7),
            (59, "91.30", 3),
        ]:
            aggregator.add("KO", utc(27, 14, 0, second), Decimal(price), volume, NEW_YORK)

        minute = next(c for s, tf, c, _ in aggregator.pending() if tf is Timeframe.M1)

        assert minute == Candle(
            utc(27, 14), Decimal("91.20"), Decimal("91.40"), Decimal("91.10"), Decimal("91.30"), 25
        )

    def test_a_new_minute_starts_a_new_candle(self) -> None:
        aggregator = CandleAggregator()
        aggregator.add("KO", utc(27, 14, 0, 59), Decimal("91.30"), 3, NEW_YORK)
        aggregator.add("KO", utc(27, 14, 1, 0), Decimal("91.35"), 4, NEW_YORK)

        # La minute en cours est la dernière ; la minute finie (14:00) attend son enregistrement
        minute = [c for s, tf, c, _ in aggregator.pending() if tf is Timeframe.M1][-1]
        hour = next(c for s, tf, c, _ in aggregator.pending() if tf is Timeframe.H1)

        assert minute.open_time == utc(27, 14, 1)
        assert minute.open == Decimal("91.35")
        assert hour.volume == 7

    def test_only_the_volume_added_since_the_last_save_is_sent(self) -> None:
        aggregator = CandleAggregator()
        aggregator.add("KO", utc(27, 14, 0, 1), Decimal("91.20"), 10, NEW_YORK)
        first = aggregator.pending()
        aggregator.mark_saved(first)
        aggregator.add("KO", utc(27, 14, 0, 2), Decimal("91.25"), 4, NEW_YORK)

        second = {tf: (candle, added) for s, tf, candle, added in aggregator.pending()}

        assert all(added == 10 for *_, added in first)
        assert second[Timeframe.M1][1] == 4  # en base : 10 + 4 = 14
        assert second[Timeframe.M1][0].volume == 14

    def test_a_candle_finished_before_its_save_is_still_saved(self) -> None:
        # 14:00:58 puis 14:01:02, sans enregistrement entre les deux (il a lieu toutes les 5 s)
        aggregator = CandleAggregator()
        aggregator.add("KO", utc(27, 14, 0, 58), Decimal("91.30"), 3, NEW_YORK)
        aggregator.add("KO", utc(27, 14, 1, 2), Decimal("91.35"), 4, NEW_YORK)

        minutes = [
            (candle.open_time, candle.close, added)
            for _, timeframe, candle, added in aggregator.pending()
            if timeframe is Timeframe.M1
        ]

        assert minutes == [
            (utc(27, 14, 0), Decimal("91.30"), 3),  # la minute finie n'est pas perdue
            (utc(27, 14, 1), Decimal("91.35"), 4),
        ]

    def test_a_saved_finished_candle_is_not_sent_again(self) -> None:
        aggregator = CandleAggregator()
        aggregator.add("KO", utc(27, 14, 0, 58), Decimal("91.30"), 3, NEW_YORK)
        aggregator.add("KO", utc(27, 14, 1, 2), Decimal("91.35"), 4, NEW_YORK)

        aggregator.mark_saved(aggregator.pending())

        assert aggregator.pending() == []

    def test_nothing_is_pending_after_a_save(self) -> None:
        aggregator = CandleAggregator()
        aggregator.add("KO", utc(27, 14, 0, 1), Decimal("91.20"), 10, NEW_YORK)

        aggregator.mark_saved(aggregator.pending())

        assert aggregator.pending() == []
