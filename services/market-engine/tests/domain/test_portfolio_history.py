"""Historique du portefeuille d'aujourd'hui (F-RSK-01) : taux de change de chaque journée, journées
communes, valeurs à quantité constante."""

from datetime import date

import numpy as np
import pytest

from app.domain.portfolio_history import (
    MissingExchangeRateError,
    align,
    common_days,
    exchange_rate_history,
    holding_values,
    in_reference_currency,
)

MONDAY, TUESDAY, WEDNESDAY = date(2026, 10, 26), date(2026, 10, 27), date(2026, 10, 28)
PAIRS = {
    ("EUR", "USD"): {MONDAY: 1.10, TUESDAY: 1.20},
    ("USD", "JPY"): {MONDAY: 150.0, TUESDAY: 160.0},
    ("GBP", "USD"): {MONDAY: 1.25, WEDNESDAY: 1.30},
}


class TestExchangeRates:
    def test_same_currency_needs_no_rate(self) -> None:
        assert exchange_rate_history("USD", "USD", PAIRS) is None

    def test_direct_and_inverse_pairs(self) -> None:
        assert exchange_rate_history("EUR", "USD", PAIRS) == {MONDAY: 1.10, TUESDAY: 1.20}
        inverse = exchange_rate_history("USD", "EUR", PAIRS)
        assert inverse is not None
        assert inverse[MONDAY] == pytest.approx(1 / 1.10)

    def test_a_cross_through_the_dollar_keeps_the_days_of_both_legs(self) -> None:
        # 1 GBP = 1,25 USD et 1 USD = 150 JPY → 1 GBP = 187,5 JPY ; mardi : pas de GBP/USD
        rates = exchange_rate_history("GBP", "JPY", PAIRS)
        assert rates is not None
        assert set(rates) == {MONDAY}
        assert rates[MONDAY] == pytest.approx(187.5)

    def test_a_currency_without_any_pair_is_refused(self) -> None:
        with pytest.raises(MissingExchangeRateError):
            exchange_rate_history("CHF", "EUR", PAIRS)

    def test_closes_are_converted_on_the_days_of_both(self) -> None:
        airbus_in_euros = {MONDAY: 200.0, TUESDAY: 210.0, WEDNESDAY: 205.0}
        assert in_reference_currency(airbus_in_euros, PAIRS[("EUR", "USD")]) == {
            MONDAY: pytest.approx(220.0),
            TUESDAY: pytest.approx(252.0),
        }


class TestAlignment:
    def test_only_the_days_every_series_has(self) -> None:
        series = [{MONDAY: 1.0, TUESDAY: 2.0, WEDNESDAY: 3.0}, {TUESDAY: 5.0, WEDNESDAY: 6.0}]
        assert common_days(series) == [TUESDAY, WEDNESDAY]

    def test_the_window_keeps_the_most_recent_days(self) -> None:
        series = [{MONDAY: 1.0, TUESDAY: 2.0, WEDNESDAY: 4.0}]
        history = align(series, window_returns=1)

        assert history.days == [TUESDAY, WEDNESDAY]
        assert history.prices.tolist() == [[2.0], [4.0]]

    def test_values_at_constant_quantity_end_on_today_s_values(self) -> None:
        # Cours 50 → 100 ; position valant 1 000 aujourd'hui : elle valait 500 la veille
        values = holding_values(np.array([[50.0, 10.0], [100.0, 20.0]]), np.array([1_000.0, 300.0]))

        assert values.tolist() == [[500.0, 150.0], [1_000.0, 300.0]]
