"""Le rapprochement des volumes journaliers (AUD-03) : séances terminées seulement."""

from datetime import UTC, date, datetime
from decimal import Decimal

from app.domain.candles import Candle
from app.services.real_volume_reconciliation import completed_sessions


def day_candle(day: date, volume: int) -> Candle:
    price = Decimal(100)
    return Candle(
        datetime(day.year, day.month, day.day, tzinfo=UTC), price, price, price, price, volume
    )


def test_only_finished_sessions_since_the_start_are_reconciled() -> None:
    candles = [
        day_candle(date(2026, 11, 20), 1_000),
        day_candle(date(2026, 11, 23), 1_200),
        # Séance en cours : son volume partiel reste au fil, jamais remplacé par un cumul publié
        day_candle(date(2026, 11, 24), 300),
    ]

    kept = completed_sessions(candles, since=date(2026, 11, 23), in_progress=date(2026, 11, 24))

    assert [candle.volume for candle in kept] == [1_200]
