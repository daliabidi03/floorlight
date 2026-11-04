"""Corrélations estimées sur l'historique (F-MKT-13), sur des exemples calculés à la main."""

from datetime import date, timedelta

import numpy as np
import pytest

from app.domain.correlation_defaults import is_positive_definite
from app.domain.correlation_estimate import (
    MIN_OBSERVATIONS,
    correlation_for,
    daily_changes,
    estimate_correlation,
    log_returns,
)

MONDAY = date(2026, 1, 5)


def days(count: int) -> list[date]:
    return [MONDAY + timedelta(days=offset) for offset in range(count)]


def repeated(pattern: list[float], count: int) -> dict[date, float]:
    """Le motif répété : les moyennes, variances et covariances gardent les mêmes rapports."""
    values = (pattern * (count // len(pattern) + 1))[:count]
    return dict(zip(days(count), values, strict=True))


def test_log_returns_compare_each_close_to_the_previous_one() -> None:
    closes = {date(2026, 1, 5): 100.0, date(2026, 1, 6): 110.0, date(2026, 1, 7): 99.0}

    returns = log_returns(closes)

    # ln(110/100) = 0,0953102 ; ln(99/110) = ln(0,9) = -0,1053605
    assert list(returns) == [date(2026, 1, 6), date(2026, 1, 7)]
    assert returns[date(2026, 1, 6)] == pytest.approx(0.0953102, abs=1e-7)
    assert returns[date(2026, 1, 7)] == pytest.approx(-0.1053605, abs=1e-7)


def test_a_negative_close_has_no_logarithm_so_its_returns_are_left_out() -> None:
    # Pétrole, 20/04/2020 : clôture à -37,63 USD
    closes = {date(2020, 4, 17): 18.27, date(2020, 4, 20): -37.63, date(2020, 4, 21): 10.01}

    assert log_returns(closes) == {}


def test_curve_factors_move_by_their_daily_change() -> None:
    levels = {date(2026, 1, 5): 0.040, date(2026, 1, 6): 0.045, date(2026, 1, 7): 0.043}

    changes = daily_changes(levels)

    assert changes[date(2026, 1, 6)] == pytest.approx(0.005)
    assert changes[date(2026, 1, 7)] == pytest.approx(-0.002)


def test_pearson_correlations_match_the_hand_computed_values() -> None:
    # Écarts à la moyenne (2,5) : x = -1,5 -0,5 0,5 1,5 ; w = -1,5 0,5 -0,5 1,5 ;
    # v = -1,5 -0,5 1,5 0,5. Somme des carrés : 5 pour chacun.
    # cov(x, w) = 2,25 - 0,25 - 0,25 + 2,25 = 4 → r = 4/5 = 0,8
    # cov(x, v) = 2,25 + 0,25 + 0,75 + 0,75 = 4 → r = 0,8
    # cov(w, v) = 2,25 - 0,25 - 0,75 + 0,75 = 2 → r = 2/5 = 0,4
    series = {
        "X": repeated([1, 2, 3, 4], 60),
        "W": repeated([1, 3, 2, 4], 60),
        "V": repeated([1, 2, 4, 3], 60),
    }

    estimate = estimate_correlation(series)

    assert estimate.drivers == ["X", "W", "V"]
    np.testing.assert_allclose(
        estimate.matrix, [[1, 0.8, 0.8], [0.8, 1, 0.4], [0.8, 0.4, 1]], atol=1e-12
    )
    assert estimate.observations == 60
    assert (estimate.first_day, estimate.last_day) == (MONDAY, MONDAY + timedelta(days=59))


def test_only_the_days_common_to_every_series_are_kept_then_the_latest_window() -> None:
    first = repeated([1, 2, 3, 4], 100)
    second = repeated([1, 3, 2, 4], 100)
    del second[MONDAY + timedelta(days=50)]  # jour férié sur la seconde place

    estimate = estimate_correlation({"A": first, "B": second}, window=80)

    assert estimate.observations == 80
    assert estimate.last_day == MONDAY + timedelta(days=99)
    assert estimate.first_day == MONDAY + timedelta(days=19)  # 100 - 80 + 1 jour retiré


def test_too_few_common_days_are_refused() -> None:
    series = {"A": repeated([1, 2, 3, 4], 59), "B": repeated([1, 3, 2, 4], 59)}

    with pytest.raises(ValueError, match=f"au moins {MIN_OBSERVATIONS}"):
        estimate_correlation(series)


def test_a_series_too_short_for_the_window_is_set_aside_instead_of_sinking_the_estimate() -> None:
    """Le 04/11/2026, KVUE n'avait plus qu'une séance chez Yahoo : 0 jour commun à 969 séries, donc
    plus aucune corrélation estimée. La série trop courte reçoit ses corrélations par défaut."""
    pattern = [1.0, 2.0, 3.0, 4.0]
    other = [1.0, 3.0, 2.0, 4.0]
    series = {
        "A": repeated(pattern, 90),
        "B": repeated(other, 90),
        "SHORT": repeated(pattern, 1),
    }

    estimate = estimate_correlation(series, window=80)

    assert estimate.drivers == ["A", "B"]
    assert estimate.observations == 80
    assert estimate.set_aside == ["SHORT"]


def test_a_series_that_never_moves_has_no_correlation() -> None:
    series = {"A": repeated([1, 2, 3, 4], 60), "FLAT": repeated([0.0], 60)}

    with pytest.raises(ValueError, match="ne varie pas"):
        estimate_correlation(series)


def test_the_simulator_gets_the_sub_matrix_of_its_drivers_in_its_own_order() -> None:
    estimate = estimate_correlation(
        {
            "X": repeated([1, 2, 3, 4], 60),
            "W": repeated([1, 3, 2, 4], 60),
            "V": repeated([1, 2, 4, 3], 60),
        }
    )

    matrix = correlation_for(["V", "X"], estimate)

    assert matrix is not None
    np.testing.assert_allclose(matrix, [[1, 0.8], [0.8, 1]], atol=1e-12)
    assert correlation_for(["X", "UNKNOWN"], estimate) is None


def test_correlations_stay_between_minus_one_and_one_on_real_like_returns() -> None:
    random = np.random.default_rng(7)
    common = random.normal(0, 0.01, 300)
    series = {
        name: dict(zip(days(300), (common * weight + random.normal(0, 0.01, 300)), strict=True))
        for name, weight in (("A", 1.0), ("B", 0.5), ("C", -1.0))
    }

    matrix = estimate_correlation(series).matrix

    assert np.all(np.abs(matrix) <= 1 + 1e-12)
    assert matrix[0, 2] < 0 < matrix[0, 1]
    assert is_positive_definite(matrix)  # utilisable tel quel par Cholesky (F-MKT-05)
