"""Indicateurs macroéconomiques : périodes, fréquence retenue, dernier chiffre et tendance."""

from datetime import date

import pytest

from app.domain.macro import (
    Frequency,
    MacroIndicatorKind,
    MacroObservation,
    MacroReading,
    Zone,
    latest_readings,
    period_end,
    preferred_frequency,
    rate_from_percent,
)


def observation(
    period: str,
    value: float,
    frequency: Frequency = Frequency.MONTHLY,
    zone: Zone = Zone.US,
    kind: MacroIndicatorKind = MacroIndicatorKind.POLICY_RATE,
) -> MacroObservation:
    return MacroObservation(zone, kind, frequency, period, value, "BIS_STATISTICS")


@pytest.mark.parametrize(
    ("period", "expected"),
    [
        ("2026-09", date(2026, 9, 30)),
        ("2024-02", date(2024, 2, 29)),
        ("2026-Q2", date(2026, 6, 30)),
        ("2025-Q4", date(2025, 12, 31)),
        ("2025", date(2025, 12, 31)),
    ],
)
def test_a_period_ends_on_its_last_day(period: str, expected: date) -> None:
    assert period_end(period) == expected


@pytest.mark.parametrize(
    ("published", "rate"),
    [("3.875", 0.03875), ("3.364825", 0.03364825), ("0", 0.0), ("-0.75", -0.0075)],
)
def test_a_published_percentage_becomes_a_decimal_rate(published: str, rate: float) -> None:
    # -0,75 % : taux directeur suisse de 2015 à 2022 (un taux peut être négatif)
    assert rate_from_percent(published) == rate


def test_an_unknown_period_writing_is_refused() -> None:
    with pytest.raises(ValueError):
        period_end("septembre 2026")


def test_the_finest_frequency_is_kept_for_each_country() -> None:
    # Le Japon publie un chômage mensuel ; la Suisse seulement trimestriel et annuel.
    japan_monthly = observation("2026-08", 0.025, Frequency.MONTHLY, Zone.JAPAN)
    japan_quarterly = observation("2026-Q2", 0.025, Frequency.QUARTERLY, Zone.JAPAN)
    swiss_annual = observation("2025", 0.0484, Frequency.ANNUAL, Zone.SWITZERLAND)
    swiss_quarterly = observation("2026-Q2", 0.0503, Frequency.QUARTERLY, Zone.SWITZERLAND)

    kept = preferred_frequency([japan_quarterly, swiss_annual, japan_monthly, swiss_quarterly])

    assert kept == [japan_monthly, swiss_quarterly]


def test_the_change_is_the_difference_of_the_rates() -> None:
    # Taux directeur américain : 3,625 % fin août, 3,875 % fin septembre 2026 (BRI)
    # 0,03875 - 0,03625 = 0,0025, soit +0,25 point de pourcentage
    reading = MacroReading(observation("2026-09", 0.03875), observation("2026-08", 0.03625))

    assert reading.change == 0.0025


def test_a_change_is_rounded_like_the_stored_values() -> None:
    # 0,03248577 - 0,02942874 = 0,00305703 (sans le bruit de la virgule flottante)
    reading = MacroReading(observation("2026-08", 0.03248577), observation("2026-07", 0.02942874))

    assert reading.change == 0.00305703


def test_a_single_figure_has_no_change() -> None:
    assert MacroReading(observation("2026-09", 0.03875), None).change is None


def test_the_latest_figure_follows_the_periods_not_the_row_order() -> None:
    august = observation("2026-08", 0.03625)
    july = observation("2026-07", 0.035)
    september = observation("2026-09", 0.03875)
    euro_area = observation("2026-09", 0.025, zone=Zone.EUROZONE)

    readings = latest_readings([august, euro_area, september, july])

    assert readings == [MacroReading(september, august), MacroReading(euro_area, None)]


def test_readings_follow_the_order_of_zones_then_indicators() -> None:
    swiss_rate = observation("2026-09", 0.0, zone=Zone.SWITZERLAND)
    us_inflation = observation("2026-08", 0.034, kind=MacroIndicatorKind.INFLATION)
    us_rate = observation("2026-09", 0.03875)

    readings = latest_readings([swiss_rate, us_inflation, us_rate])

    assert [reading.latest for reading in readings] == [us_rate, us_inflation, swiss_rate]
