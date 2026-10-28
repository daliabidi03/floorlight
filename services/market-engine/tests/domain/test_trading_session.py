"""Horaires de séance : exemples calculés à la main, changements d'heure compris.

Repères de l'automne 2026 :
- Europe : passage à l'heure d'hiver le dimanche 25/10/2026 (Paris = UTC+1 ensuite).
- États-Unis : passage à l'heure d'hiver le dimanche 01/11/2026 (New York = UTC-4 avant,
  UTC-5 après ; Chicago = UTC-5 avant, UTC-6 après).
"""

from dataclasses import replace
from datetime import UTC, date, datetime, time
from zoneinfo import ZoneInfo

import pytest

from app.domain.trading_session import (
    SessionState,
    SessionWindow,
    Weekday,
    WeeklySchedule,
    WeeklyTime,
)

WEEKDAYS = ("MON", "TUE", "WED", "THU", "FRI")


def weekdays(opens: str, closes: str, pre_open_minutes: int = 0) -> tuple[SessionWindow, ...]:
    return tuple(
        SessionWindow(
            WeeklyTime.parse(f"{day} {opens}"),
            WeeklyTime.parse(f"{day} {closes}"),
            pre_open_minutes,
        )
        for day in WEEKDAYS
    )


NYSE = WeeklySchedule(ZoneInfo("America/New_York"), weekdays("09:30", "16:00", 180))
EURONEXT_PARIS = WeeklySchedule(ZoneInfo("Europe/Paris"), weekdays("09:00", "17:30", 105))
FOREX = WeeklySchedule(
    ZoneInfo("America/New_York"),
    (SessionWindow(WeeklyTime.parse("SUN 17:00"), WeeklyTime.parse("FRI 17:00")),),
)
CME_GLOBEX = WeeklySchedule(
    ZoneInfo("America/Chicago"),
    (
        SessionWindow(WeeklyTime.parse("SUN 17:00"), WeeklyTime.parse("MON 16:00"), 60),
        SessionWindow(WeeklyTime.parse("MON 17:00"), WeeklyTime.parse("TUE 16:00")),
        SessionWindow(WeeklyTime.parse("TUE 17:00"), WeeklyTime.parse("WED 16:00")),
        SessionWindow(WeeklyTime.parse("WED 17:00"), WeeklyTime.parse("THU 16:00")),
        SessionWindow(WeeklyTime.parse("THU 17:00"), WeeklyTime.parse("FRI 16:00")),
    ),
)


def utc(year: int, month: int, day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(year, month, day, hour, minute, tzinfo=UTC)


def test_nyse_is_open_on_a_tuesday_morning_in_new_york() -> None:
    # Mardi 27/10/2026 14:00 UTC = 10:00 à New York (UTC-4) : séance de 09:30 à 16:00.
    status = NYSE.status_at(utc(2026, 10, 27, 14))

    assert status.state is SessionState.OPEN
    assert status.next_change_at == utc(2026, 10, 27, 20)  # 16:00 à New York
    assert status.next_state is SessionState.CLOSED


def test_nyse_pre_opening_starts_three_hours_before_the_bell() -> None:
    # 12:00 UTC = 08:00 à New York : pré-ouverture depuis 06:30, ouverture à 09:30 (13:30 UTC).
    status = NYSE.status_at(utc(2026, 10, 27, 12))

    assert status.state is SessionState.PRE_OPEN
    assert status.next_change_at == utc(2026, 10, 27, 13, 30)
    assert status.next_state is SessionState.OPEN


def test_nyse_weekend_ends_with_monday_pre_opening_after_the_us_clock_change() -> None:
    # Samedi 31/10/2026 : fermé. Lundi 02/11, New York est passé à UTC-5 :
    # pré-ouverture à 06:30 locale = 11:30 UTC (et non 10:30 comme une semaine plus tôt).
    status = NYSE.status_at(utc(2026, 10, 31, 15))

    assert status.state is SessionState.CLOSED
    assert status.next_change_at == utc(2026, 11, 2, 11, 30)
    assert status.next_state is SessionState.PRE_OPEN


def test_euronext_paris_opens_at_eight_utc_after_the_european_clock_change() -> None:
    # Mardi 27/10/2026, Paris = UTC+1 : 09:00 à Paris = 08:00 UTC.
    assert EURONEXT_PARIS.status_at(utc(2026, 10, 27, 7, 59)).state is SessionState.PRE_OPEN
    assert EURONEXT_PARIS.status_at(utc(2026, 10, 27, 8)).state is SessionState.OPEN
    assert EURONEXT_PARIS.status_at(utc(2026, 10, 27, 16, 30)).state is SessionState.CLOSED


def test_cme_globex_opens_on_sunday_evening_and_pauses_every_day() -> None:
    # Dimanche 25/10/2026, Chicago = UTC-5 : pré-ouverture 16:00-17:00 locale, puis séance.
    assert CME_GLOBEX.status_at(utc(2026, 10, 25, 21, 30)).state is SessionState.PRE_OPEN
    assert CME_GLOBEX.status_at(utc(2026, 10, 25, 22, 30)).state is SessionState.OPEN
    # Lundi 26/10 21:30 UTC = 16:30 à Chicago : pause quotidienne jusqu'à 17:00 (22:00 UTC).
    pause = CME_GLOBEX.status_at(utc(2026, 10, 26, 21, 30))
    assert pause.state is SessionState.CLOSED
    assert pause.next_change_at == utc(2026, 10, 26, 22)


def test_forex_closes_on_friday_evening_and_reopens_on_sunday_after_the_us_clock_change() -> None:
    # Vendredi 30/10/2026 21:30 UTC = 17:30 à New York : fermé depuis 17:00.
    # Réouverture dimanche 01/11 17:00 à New York, déjà en UTC-5 : 22:00 UTC.
    status = FOREX.status_at(utc(2026, 10, 30, 21, 30))

    assert status.state is SessionState.CLOSED
    assert status.next_change_at == utc(2026, 11, 1, 22)
    assert FOREX.status_at(utc(2026, 10, 28, 3)).state is SessionState.OPEN


def test_trading_seconds_per_year_follows_the_length_of_a_session() -> None:
    # NYSE : 6 h 30 par jour = 23 400 s ; 252 jours = 5 896 800 s.
    assert NYSE.trading_seconds_per_year() == pytest.approx(5_896_800)
    # Forex : du dimanche 17:00 au vendredi 17:00 = 120 h = 24 h par jour ouvré ; 252 jours.
    assert FOREX.trading_seconds_per_year() == pytest.approx(252 * 86_400)


def test_a_window_may_close_on_another_day() -> None:
    sunday_to_friday = SessionWindow(WeeklyTime.parse("SUN 17:00"), WeeklyTime.parse("FRI 17:00"))
    same_day = SessionWindow(WeeklyTime.parse("MON 09:30"), WeeklyTime.parse("MON 16:00"))

    assert sunday_to_friday.days_until_close() == 5
    assert same_day.days_until_close() == 0


def test_weekly_time_is_read_and_written_the_same_way() -> None:
    weekly_time = WeeklyTime.parse("WED 17:30")

    assert weekly_time == WeeklyTime(Weekday.WED, time(17, 30))
    assert str(weekly_time) == "WED 17:30"


@pytest.mark.parametrize("text", ["LUNDI 09:30", "MON", "MON 25:00", ""])
def test_a_malformed_weekly_time_is_refused(text: str) -> None:
    with pytest.raises(ValueError):
        WeeklyTime.parse(text)


def test_an_instant_without_timezone_is_refused() -> None:
    with pytest.raises(ValueError, match="fuseau"):
        NYSE.status_at(datetime(2026, 10, 27, 14))  # volontairement sans fuseau


def test_a_schedule_without_session_is_refused() -> None:
    with pytest.raises(ValueError):
        WeeklySchedule(ZoneInfo("Europe/Paris"), ())


def test_the_session_in_progress_is_known_and_none_when_closed() -> None:
    session = NYSE.session_containing(utc(2026, 10, 27, 14))

    assert session is not None
    assert session.opens_at == utc(2026, 10, 27, 13, 30)
    assert session.closes_at == utc(2026, 10, 27, 20)
    assert NYSE.session_containing(utc(2026, 10, 27, 12)) is None  # pré-ouverture


def test_a_stock_trading_day_runs_from_midnight_to_midnight_in_new_york() -> None:
    start, end = NYSE.trading_day_bounds(date(2026, 10, 27))

    # Heure d'été à New York (UTC-4) : minuit local = 04:00 UTC
    assert (start, end) == (utc(2026, 10, 27, 4), utc(2026, 10, 28, 4))
    assert NYSE.open_seconds_between(start, end) == 6.5 * 3600  # 09:30 → 16:00


def test_a_forex_trading_day_starts_at_five_pm_the_day_before() -> None:
    forex = replace(FOREX, trading_day_starts_at=time(17))  # comme en base (migration 0004)

    start, end = forex.trading_day_bounds(date(2026, 10, 27))

    # Mardi 27/10 : de lundi 17:00 à mardi 17:00 à New York (21:00 UTC), 24 h de séance
    assert (start, end) == (utc(2026, 10, 26, 21), utc(2026, 10, 27, 21))
    assert forex.open_seconds_between(start, end) == 24 * 3600
    saturday_start, saturday_end = forex.trading_day_bounds(date(2026, 10, 31))
    assert forex.open_seconds_between(saturday_start, saturday_end) == 0


def test_open_seconds_count_only_the_session() -> None:
    # Mardi 27/10, NYSE ouvert de 13:30 à 20:00 UTC
    assert NYSE.open_seconds_between(utc(2026, 10, 27, 4), utc(2026, 10, 27, 14)) == 1800
    assert NYSE.open_seconds_between(utc(2026, 10, 27, 14), utc(2026, 10, 27, 16)) == 7200
    assert NYSE.open_seconds_between(utc(2026, 10, 27, 16), utc(2026, 10, 27, 14)) == 0
