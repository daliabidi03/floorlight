"""Dates de départ du rejeu : communes à l'historique réel de tous les instruments."""

from datetime import date

from app.services.candle_repository import HistoryRange
from app.services.engine_settings_service import ReplayBounds, replay_bounds_of

KO = HistoryRange("KO", date(2007, 1, 3), date(2026, 10, 26), "YAHOO_FINANCE")
TTE = HistoryRange("TTE", date(2007, 1, 2), date(2026, 10, 24), "YAHOO_FINANCE")
# Instrument ajouté par l'administrateur : 5 ans d'historique synthétique seulement
NESN = HistoryRange("NESN", date(2021, 11, 1), date(2026, 10, 27), "SYNTHETIC", is_synthetic=True)


def test_the_replay_starts_the_day_after_the_first_day_every_real_history_shares() -> None:
    # Premier jour commun : le 03/01/2007 ; le lendemain, chacun a une clôture de veille
    assert replay_bounds_of([KO, TTE]) == ReplayBounds(date(2007, 1, 4), date(2026, 10, 24))


def test_an_added_instrument_with_a_synthetic_history_does_not_shorten_the_replay() -> None:
    assert replay_bounds_of([KO, TTE, NESN]) == ReplayBounds(date(2007, 1, 4), date(2026, 10, 24))


def test_without_real_history_the_synthetic_histories_are_used() -> None:
    assert replay_bounds_of([NESN]) == ReplayBounds(date(2021, 11, 2), date(2026, 10, 27))
    assert replay_bounds_of([]) == ReplayBounds(None, None)


def test_a_single_common_day_leaves_no_possible_start() -> None:
    one_day = HistoryRange("KO", date(2026, 10, 26), date(2026, 10, 26), "YAHOO_FINANCE")

    assert replay_bounds_of([one_day]) == ReplayBounds(None, None)


def test_a_recent_listing_does_not_empty_the_window_of_the_others() -> None:
    """Le 04/11/2026, KVUE n'avait plus qu'une séance chez Yahoo : plus aucune date de départ."""
    recent = HistoryRange("KVUE", date(2026, 10, 30), date(2026, 10, 30), "YAHOO_FINANCE")

    bounds = replay_bounds_of([KO, TTE, recent])

    assert bounds == replay_bounds_of([KO, TTE])
