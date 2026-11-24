def test_without_a_close_of_the_index_today_its_one_day_return_is_left_out() -> None:
    # AUD-23 : le matin, New York n'a pas coté ; l'indice recopiait la veille et valait 0,00 %
    from datetime import date as day

    from app.domain.portfolio_performance import Period, PeriodReturn, ValuePoint
    from app.services.performance_service import without_unquoted_day

    points = [
        ValuePoint(day=day(2026, 11, 23), value=100.0),
        ValuePoint(day=day(2026, 11, 24), value=101.0),
    ]
    returns = [
        PeriodReturn(Period.ONE_DAY, points[0], points[1], 0.0, is_since_start=False),
        PeriodReturn(Period.SINCE_START, points[0], points[1], 0.01, is_since_start=True),
    ]
    yesterday_only = {day(2026, 11, 23): 6_600.0}
    both_days = {**yesterday_only, day(2026, 11, 24): 6_650.0}

    assert [found.period for found in without_unquoted_day(returns, points, yesterday_only)] == [
        Period.SINCE_START
    ]
    assert without_unquoted_day(returns, points, both_days) == returns
