"""Mois à préparer d'avance pour les partitions des bougies (ADR-018 D2)."""

from datetime import UTC, date, datetime

from app.domain.monthly_partitions import last_month_to_prepare


def test_three_months_after_the_current_one() -> None:
    assert last_month_to_prepare(datetime(2026, 10, 30, 21, 0, tzinfo=UTC)) == date(2027, 1, 1)


def test_the_year_changes_from_october_on() -> None:
    assert last_month_to_prepare(datetime(2026, 9, 30, 23, 59, tzinfo=UTC)) == date(2026, 12, 1)
    assert last_month_to_prepare(datetime(2026, 12, 1, 0, 0, tzinfo=UTC)) == date(2027, 3, 1)
