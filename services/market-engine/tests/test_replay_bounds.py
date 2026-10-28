"""Dates de départ du rejeu : communes à l'historique réel de tous les instruments."""

from datetime import date

from app.services.candle_repository import HistoryRange
from app.services.engine_settings_service import ReplayBounds, replay_bounds_of

KO = HistoryRange("KO", date(2007, 1, 3), date(2026, 10, 26), "YAHOO_FINANCE")
TTE = HistoryRange("TTE", date(2007, 1, 2), date(2026, 10, 24), "YAHOO_FINANCE")
# Instrument ajouté par l'administrateur : 5 ans d'historique synthétique seulement
NESN = HistoryRange("NESN", date(2021, 11, 1), date(2026, 10, 27), "SYNTHETIC", is_synthetic=True)


def test_the_replay_covers_the_days_every_real_history_shares() -> None:
    assert replay_bounds_of([KO, TTE]) == ReplayBounds(date(2007, 1, 3), date(2026, 10, 24))


def test_an_added_instrument_with_a_synthetic_history_does_not_shorten_the_replay() -> None:
    assert replay_bounds_of([KO, TTE, NESN]) == ReplayBounds(date(2007, 1, 3), date(2026, 10, 24))


def test_without_real_history_the_synthetic_histories_are_used() -> None:
    assert replay_bounds_of([NESN]) == ReplayBounds(date(2021, 11, 1), date(2026, 10, 27))
    assert replay_bounds_of([]) == ReplayBounds(None, None)
