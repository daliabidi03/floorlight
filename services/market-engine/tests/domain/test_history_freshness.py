"""Fraîcheur de l'historique réel (EXT-242, A.2 n° 1)."""

from datetime import date

from app.domain.history_freshness import business_days_after, history_freshness


def test_business_days_skip_the_weekend() -> None:
    assert business_days_after(date(2026, 11, 20), date(2026, 11, 23)) == 1  # vendredi → lundi
    assert business_days_after(date(2026, 11, 3), date(2026, 11, 25)) == 16


def test_two_business_days_of_delay_are_tolerated_three_are_late() -> None:
    # Jeudi 26/11 : la référence est le mercredi 25/11
    freshness = history_freshness(
        [date(2026, 11, 25), date(2026, 11, 23), date(2026, 11, 20), date(2026, 11, 3)],
        date(2026, 11, 26),
    )
    assert freshness.reference_day == date(2026, 11, 25)
    # Le 23/11 (2 jours ouvrés) est admis, un jour férié en fait partie ; le 20/11 et le 03/11 non
    assert (freshness.instruments, freshness.late) == (4, 2)
    assert freshness.oldest_last_day == date(2026, 11, 3)
    assert not freshness.is_up_to_date


def test_an_up_to_date_history_has_nothing_late() -> None:
    freshness = history_freshness([date(2026, 11, 25)], date(2026, 11, 26))
    assert freshness.is_up_to_date and freshness.oldest_last_day is None
