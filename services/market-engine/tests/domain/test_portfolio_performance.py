"""Performance d'un portefeuille (F-PRF-01 à F-PRF-03), sur des exemples calculés à la main."""

from datetime import date

import pytest

from app.domain.portfolio_performance import (
    DayState,
    Period,
    ValuePoint,
    calendar_days,
    last_known,
    period_return,
    period_start_day,
    rebased,
    value_curve,
)

# Lundi 19 au vendredi 23 octobre 2026 ; KO en dollars, AIR en euros (1 EUR = 1,10 puis 1,20 USD)
KO = {date(2026, 10, 19): 60.0, date(2026, 10, 20): 62.0, date(2026, 10, 22): 63.0}
AIR = {date(2026, 10, 19): 150.0, date(2026, 10, 23): 160.0}
EURUSD = {date(2026, 10, 19): 1.10, date(2026, 10, 22): 1.20}


def price(symbol: str, day: date) -> float | None:
    if symbol == "KO":
        return last_known(KO, day)
    close = last_known(AIR, day)
    rate = last_known(EURUSD, day)
    return None if close is None or rate is None else close * rate


def test_weekends_are_skipped_but_the_opening_day_always_counts() -> None:
    assert calendar_days(date(2026, 10, 17), date(2026, 10, 20)) == [
        date(2026, 10, 17),
        date(2026, 10, 19),
        date(2026, 10, 20),
    ]


def test_each_day_is_cash_plus_quantities_at_the_last_known_converted_close() -> None:
    states = [
        DayState(date(2026, 10, 19), 10_000.0, {}),
        DayState(date(2026, 10, 20), 8_760.0, {"KO": 20.0}),
        DayState(date(2026, 10, 22), 7_110.0, {"KO": 20.0, "AIR": 10.0}),
    ]

    curve = value_curve(states, date(2026, 10, 23), price)

    # 19 : 10 000 ; 20 : 8 760 + 20 x 62 = 10 000 ; 21 : KO garde 62 → 10 000
    # 22 : 7 110 + 20 x 63 + 10 x 150 x 1,20 = 10 170
    # 23 : 7 110 + 1 260 + 10 x 160 x 1,20 = 10 290
    assert [point.value for point in curve] == pytest.approx(
        [10_000.0, 10_000.0, 10_000.0, 10_170.0, 10_290.0]
    )


def test_a_day_without_any_known_price_is_left_out() -> None:
    states = [DayState(date(2026, 10, 16), 5_000.0, {"KO": 10.0})]

    curve = value_curve(states, date(2026, 10, 19), price)

    # 16 octobre : aucune clôture de KO connue → jour écarté ; 19 : 5 000 + 600
    assert curve == [ValuePoint(date(2026, 10, 19), 5_600.0)]


def test_period_starts_go_back_by_calendar_and_month_ends_are_kept() -> None:
    assert period_start_day(Period.ONE_WEEK, date(2026, 10, 23)) == date(2026, 10, 16)
    assert period_start_day(Period.ONE_MONTH, date(2026, 3, 31)) == date(2026, 2, 28)
    assert period_start_day(Period.THREE_MONTHS, date(2026, 1, 15)) == date(2025, 10, 15)
    assert period_start_day(Period.ONE_YEAR, date(2028, 2, 29)) == date(2027, 2, 28)
    # Depuis le début de l'année (EXT-89) : au départ, la dernière valeur de l'année précédente
    assert period_start_day(Period.YEAR_TO_DATE, date(2026, 11, 13)) == date(2025, 12, 31)
    assert period_start_day(Period.YEAR_TO_DATE, date(2027, 1, 4)) == date(2026, 12, 31)
    # Cinq ans : 60 mois de calendrier, fin de mois gardée (29 février → 28 février)
    assert period_start_day(Period.FIVE_YEARS, date(2026, 11, 13)) == date(2021, 11, 13)
    assert period_start_day(Period.FIVE_YEARS, date(2028, 2, 29)) == date(2023, 2, 28)
    assert period_start_day(Period.SINCE_START, date(2026, 10, 23)) is None


def test_returns_compare_the_end_with_the_last_value_at_the_start_of_the_period() -> None:
    points = [
        ValuePoint(date(2026, 10, 19), 10_000.0),
        ValuePoint(date(2026, 10, 22), 10_170.0),
        ValuePoint(date(2026, 10, 23), 10_290.0),
    ]

    one_day = period_return(points, Period.ONE_DAY, opening_value=10_000.0)
    since_start = period_return(points, Period.SINCE_START, opening_value=10_000.0)
    one_month = period_return(points, Period.ONE_MONTH, opening_value=10_000.0)

    # 1 jour : 10 290 / 10 170 - 1 = 1,1799 % ; depuis le début : 10 290 / 10 000 - 1 = 2,9 %
    assert one_day is not None and one_day.simple_return == pytest.approx(0.0117994, abs=1e-7)
    assert not one_day.is_since_start
    assert since_start is not None and since_start.simple_return == pytest.approx(0.029)
    # Portefeuille plus jeune qu'un mois : le rendement part de son premier jour, et le dit
    assert one_month is not None and one_month.is_since_start
    assert one_month.simple_return == pytest.approx(0.029)


def test_a_single_day_without_any_cost_has_a_zero_return_since_its_start() -> None:
    result = period_return(
        [ValuePoint(date(2026, 10, 19), 10_000.0)], Period.ONE_DAY, opening_value=10_000.0
    )

    assert result is not None and result.simple_return == 0.0 and result.is_since_start


def test_a_period_older_than_the_portfolio_starts_from_its_value_at_opening() -> None:
    # Erreur trouvée le 29/10/2026 (tableau de bord) : ouvert le 19/10 avec 10 000, le premier
    # achat (frais et écart) le laisse à 9 997,45 en fin de journée. Le premier point de la courbe
    # est cette fin de journée : pris comme départ, il effaçait le coût du premier jour (0 %).
    # Depuis l'ouverture : 9 997,45 / 10 000 - 1 = -0,0255 %.
    points = [ValuePoint(date(2026, 10, 19), 9_997.45)]

    one_day = period_return(points, Period.ONE_DAY, opening_value=10_000.0)

    assert one_day is not None and one_day.is_since_start
    assert one_day.start == ValuePoint(date(2026, 10, 19), 10_000.0)
    assert one_day.simple_return == pytest.approx(-0.000255)


def test_a_period_within_the_life_of_the_portfolio_ignores_the_opening_value() -> None:
    points = [ValuePoint(date(2026, 10, 19), 9_997.45), ValuePoint(date(2026, 10, 20), 10_100.0)]

    one_day = period_return(points, Period.ONE_DAY, opening_value=10_000.0)

    # 10 100 / 9 997,45 - 1 : la veille, pas l'ouverture
    assert one_day is not None and not one_day.is_since_start
    assert one_day.start.value == 9_997.45


def test_the_index_is_rebased_on_the_portfolio_first_value() -> None:
    points = [ValuePoint(date(2026, 10, 19), 10_000.0), ValuePoint(date(2026, 10, 23), 10_290.0)]
    index = {date(2026, 10, 19): 5_000.0, date(2026, 10, 22): 5_100.0}

    # 10 000 x 5 100 / 5 000 = 10 200 (dernière clôture connue le 23)
    result = rebased(points, index)
    assert [point.day for point in result] == [date(2026, 10, 19), date(2026, 10, 23)]
    assert [point.value for point in result] == pytest.approx([10_000.0, 10_200.0])
