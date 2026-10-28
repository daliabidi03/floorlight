"""Mode Rejeu historique (F-MKT-15, F-MKT-16) : chemin d'une journée, avancement, horloge."""

from datetime import UTC, date, datetime, timedelta

import numpy as np
import pytest

from app.domain.replay import (
    ReplayClock,
    day_progress,
    extremes_in_order,
    intraday_path,
    next_opening,
    price_at,
    session_close,
)
from tests.domain.test_trading_session import FOREX, NYSE


def test_an_up_day_visits_its_low_before_its_high() -> None:
    assert extremes_in_order(open_price=100, close=104, high=105, low=98) == (98, 105)
    assert extremes_in_order(open_price=100, close=97, high=101, low=95) == (101, 95)


def test_the_path_starts_at_the_open_ends_at_the_close_and_touches_both_extremes() -> None:
    path = intraday_path(100.0, 105.0, 98.0, 104.0, np.random.default_rng(1))

    assert len(path) == 390
    assert path[0] == 100.0
    assert path[-1] == 104.0
    assert max(path) == 105.0
    assert min(path) == 98.0
    # Journée haussière : le plus bas est atteint avant le plus haut
    assert path.index(98.0) < path.index(105.0)


def test_the_same_day_gives_the_same_path() -> None:
    first = intraday_path(1.11, 1.12, 1.10, 1.105, np.random.default_rng([7, 2020]))
    second = intraday_path(1.11, 1.12, 1.10, 1.105, np.random.default_rng([7, 2020]))

    assert first == second


def test_a_negative_price_day_stays_within_its_range() -> None:
    # Pétrole, 20/04/2020 : ouverture 17,73 ; plus haut 17,85 ; plus bas -40,32 ; clôture -37,63
    path = intraday_path(17.73, 17.85, -40.32, -37.63, np.random.default_rng(3))

    assert path[0] == 17.73
    assert path[-1] == -37.63
    assert all(-40.32 <= price <= 17.85 for price in path)


def test_a_price_between_two_points_is_interpolated() -> None:
    path = [10.0, 20.0, 30.0]

    # Avancement 0,25 → position 0,5 entre 10 et 20 → 15
    assert price_at(path, 0.25) == 15.0
    assert price_at(path, 1.0) == 30.0
    assert price_at(path, 1.7) == 30.0  # au-delà de la clôture, la clôture
    assert price_at(path, -0.2) == 10.0


def test_progress_counts_only_session_time() -> None:
    start, end = NYSE.trading_day_bounds(date(2026, 10, 27))  # séance 13:30 → 20:00 UTC

    assert day_progress(NYSE, start, end, datetime(2026, 10, 27, 12, tzinfo=UTC), True) == 0
    # 16:45 UTC : 3 h 15 de séance sur 6 h 30 → la moitié
    assert day_progress(NYSE, start, end, datetime(2026, 10, 27, 16, 45, tzinfo=UTC), True) == 0.5
    assert day_progress(NYSE, start, end, datetime(2026, 10, 27, 21, tzinfo=UTC), True) == 1


def test_with_session_hours_ignored_progress_is_the_share_of_the_day() -> None:
    start, end = NYSE.trading_day_bounds(date(2026, 10, 27))  # 04:00 → 04:00 UTC

    assert day_progress(NYSE, start, end, datetime(2026, 10, 27, 16, tzinfo=UTC), False) == 0.5


def test_a_day_without_session_has_no_progress() -> None:
    start, end = NYSE.trading_day_bounds(date(2026, 10, 31))  # samedi

    assert day_progress(NYSE, start, end, datetime(2026, 10, 31, 15, tzinfo=UTC), True) is None


def test_the_virtual_clock_runs_speed_times_faster_and_can_jump() -> None:
    real = datetime(2026, 10, 28, 10, tzinfo=UTC)
    clock = ReplayClock(datetime(2020, 3, 2, 14, tzinfo=UTC), real, speed=60)

    # 10 s réelles à la vitesse 60 → 10 minutes virtuelles
    after_ten_seconds = clock.virtual_now(real + timedelta(seconds=10))
    assert after_ten_seconds == datetime(2020, 3, 2, 14, 10, tzinfo=UTC)
    clock.jump_to(datetime(2020, 3, 9, 13, 30, tzinfo=UTC), real + timedelta(seconds=10))
    assert clock.virtual_now(real + timedelta(seconds=11)) == datetime(
        2020, 3, 9, 13, 31, tzinfo=UTC
    )


def test_after_the_friday_close_the_clock_jumps_to_the_sunday_forex_opening() -> None:
    # Samedi 07/03/2020 12:00 UTC ; dimanche 08/03, passage à l'heure d'été à New York :
    # le Forex rouvre à 17:00 heure d'été (UTC-4), soit 21:00 UTC.
    saturday = datetime(2020, 3, 7, 12, tzinfo=UTC)

    assert next_opening([NYSE, FOREX], saturday) == datetime(2020, 3, 8, 21, tzinfo=UTC)


@pytest.mark.parametrize("seed", range(20))
def test_any_path_stays_within_the_day(seed: int) -> None:
    path = intraday_path(50.0, 52.0, 49.0, 49.5, np.random.default_rng(seed))

    assert all(49.0 <= price <= 52.0 for price in path)
    assert path[0] == 50.0
    assert path[-1] == 49.5


def test_the_session_of_a_day_closes_at_the_bell_or_at_the_end_of_the_day() -> None:
    nyse_start, nyse_end = NYSE.trading_day_bounds(date(2026, 10, 26))
    saturday_start, saturday_end = NYSE.trading_day_bounds(date(2026, 10, 31))

    assert session_close(NYSE, nyse_start, nyse_end) == datetime(2026, 10, 26, 20, tzinfo=UTC)
    # Forex en séance continue toute la semaine : la journée finit avec la journée de bourse
    forex_start = datetime(2026, 10, 26, 21, tzinfo=UTC)
    forex_end = datetime(2026, 10, 27, 21, tzinfo=UTC)
    assert session_close(FOREX, forex_start, forex_end) == forex_end
    assert session_close(NYSE, saturday_start, saturday_end) is None
