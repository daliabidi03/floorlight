"""Règles du prolongement quotidien de l'historique (EXT-242, A.2 n° 1)."""

from datetime import UTC, date, datetime
from decimal import Decimal

from app.domain.candles import Candle
from app.domain.history_freshness import last_completed_weekday
from app.services.history_extension import new_sessions


def candle(day: date) -> Candle:
    price = Decimal("10")
    return Candle(
        open_time=datetime(day.year, day.month, day.day, 14, 30, tzinfo=UTC),
        open=price,
        high=price,
        low=price,
        close=price,
        volume=1,
    )


def test_a_monday_looks_back_to_friday_and_a_weekday_to_the_day_before() -> None:
    assert last_completed_weekday(date(2026, 11, 23)) == date(2026, 11, 20)  # lundi → vendredi
    assert last_completed_weekday(date(2026, 11, 26)) == date(2026, 11, 25)
    assert last_completed_weekday(date(2026, 11, 22)) == date(2026, 11, 20)  # dimanche


def test_only_finished_sessions_after_the_last_known_day_are_new() -> None:
    days = [date(2026, 11, 3), date(2026, 11, 4), date(2026, 11, 25), date(2026, 11, 26)]
    kept = new_sessions([candle(day) for day in days], date(2026, 11, 3), date(2026, 11, 26))
    # Le 03/11 est déjà connu ; le 26/11, jour du passage, n'est pas fini
    assert [item.open_time.date() for item in kept] == [date(2026, 11, 4), date(2026, 11, 25)]
