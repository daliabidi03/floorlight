"""La robustesse d'une stratégie, calculée à la main (F-EXT-01 à 03)."""

from datetime import date, timedelta
from decimal import Decimal
from itertools import pairwise

import numpy as np
import pytest

from app.domain.backtest.engine import DailyBar
from app.domain.backtest.library import TemplateParameter
from app.domain.backtest.robustness import (
    daily_moments,
    deflated_sharpe,
    expected_maximum_sharpe,
    fan_sentence,
    histogram_of,
    overfit_warning,
    parameter_grid,
    rank_of,
    resampled_bars,
    split_index,
)

SEED = 11


def bars_of(count: int) -> list[DailyBar]:
    first = date(2026, 1, 1)
    return [
        DailyBar(first + timedelta(days=index), Decimal(100 + index), Decimal(101 + index))
        for index in range(count)
    ]


def test_the_last_fifth_of_the_period_is_set_aside() -> None:
    """10 séances d'amorçage, 100 séances : 80 pour régler, la 91e est la première cachée."""
    assert split_index(10, 110) == 90


def test_one_trial_expects_nothing_from_chance() -> None:
    assert expected_maximum_sharpe(1, 0.01) == 0


def test_the_expected_maximum_by_hand() -> None:
    """10 essais, écart-type 0,02 : 0,4228 x 1,2816 + 0,5772 x 1,7885 = 1,5742, soit 0,0315."""
    assert expected_maximum_sharpe(10, 0.0004) == pytest.approx(0.03148, abs=1e-4)


def test_the_deflated_sharpe_by_hand() -> None:
    """Sharpe 0,08, repère 0,03148, 500 séances, loi normale.

    (0,08 - 0,03148) x racine de 499 = 1,0839 ; divisé par racine de 1,0032 : 1,0822 ; Phi : 0,860.
    """
    deflated = deflated_sharpe(0.08, 10, 0.0004, 500, 0.0, 3.0)

    assert deflated == pytest.approx(0.8604, abs=1e-3)


def test_more_trials_never_make_a_result_more_credible() -> None:
    few = deflated_sharpe(0.08, 5, 0.0004, 500, 0.0, 3.0)
    many = deflated_sharpe(0.08, 500, 0.0004, 500, 0.0, 3.0)

    assert few is not None
    assert many is not None
    assert many < few


def test_the_moments_of_a_normal_law() -> None:
    returns = np.random.default_rng(SEED).normal(0.001, 0.01, 200_000)

    sharpe, skewness, kurtosis = daily_moments(returns)

    assert sharpe == pytest.approx(0.1, abs=0.01)
    assert skewness == pytest.approx(0, abs=0.05)
    assert kurtosis == pytest.approx(3, abs=0.05)


def test_flat_returns_have_no_sharpe() -> None:
    assert daily_moments(np.zeros(5)) == (0.0, 0.0, 3.0)


def test_half_the_sharpe_lost_gives_a_warning() -> None:
    warning = overfit_warning(1.0, 0.4, 0.99)

    assert warning is not None
    assert "moitié" in warning


def test_a_low_deflated_sharpe_gives_a_warning() -> None:
    warning = overfit_warning(1.0, 0.8, 0.90)

    assert warning is not None
    assert "hasard" in warning


def test_a_steady_strategy_gives_no_warning() -> None:
    assert overfit_warning(1.0, 0.6, 0.99) is None


def test_a_losing_strategy_has_nothing_to_deflate() -> None:
    assert overfit_warning(-0.5, -1.0, 0.1) is None


def test_the_grid_stays_inside_the_bounds() -> None:
    grid = parameter_grid(
        [
            TemplateParameter("fast", "Courte", 20, 2, 100, 1, "séances"),
            TemplateParameter("slow", "Longue", 50, 5, 60, 1, "séances"),
        ]
    )

    assert {item["fast"] for item in grid} == {10, 15, 20, 25, 30}
    assert max(item["slow"] for item in grid) == 60


def test_a_large_grid_is_thinned() -> None:
    parameters = [
        TemplateParameter(name, name, 30, 1, 100, 1, "points") for name in ("a", "b", "c")
    ]

    assert len(parameter_grid(parameters)) == 24


def test_a_resampled_history_keeps_the_calendar_and_the_warm_up() -> None:
    bars = bars_of(100)

    path = resampled_bars(bars, 30, np.random.default_rng(SEED))

    assert [bar.day for bar in path] == [bar.day for bar in bars]
    assert path[:30] == bars[:30]
    assert path[30:] != bars[30:]


def test_the_same_seed_gives_the_same_history() -> None:
    bars = bars_of(100)

    assert resampled_bars(bars, 30, np.random.default_rng(SEED)) == resampled_bars(
        bars, 30, np.random.default_rng(SEED)
    )


def test_blocks_keep_neighbouring_sessions_together() -> None:
    """Chaque séance a son propre rendement : on retrouve son rang dans l'historique tiré.

    Blocs de 5 : sur 5 enchaînements, 4 au moins relient deux séances voisines du réel.
    """
    closes = [Decimal(100)]
    for index in range(1, 61):
        closes.append((closes[-1] * (1 + Decimal(index) / 1000)).quantize(Decimal("0.0001")))
    first = date(2026, 1, 1)
    bars = [
        DailyBar(first + timedelta(days=index), close if index == 0 else closes[index - 1], close)
        for index, close in enumerate(closes)
    ]

    path = resampled_bars(bars, 1, np.random.default_rng(SEED), block_length=5)

    picks = [round((float(bar.close) / float(bar.open) - 1) * 1000) for bar in path[1:]]
    neighbours = sum(after == before + 1 for before, after in pairwise(picks))
    assert neighbours >= len(picks) * 3 / 4


def test_a_period_starting_with_the_history_does_not_read_its_last_session() -> None:
    """Sans veille connue, le chemin part de l'ouverture réelle, pas de la dernière clôture."""
    first = date(2026, 1, 1)
    closes = [Decimal(100 + index) for index in range(31)]
    opens = [closes[0], *closes[:-1]]
    bars = [
        DailyBar(first + timedelta(days=index), opens[index], closes[index])
        for index in range(len(closes))
    ]

    path = resampled_bars(bars, 0, np.random.default_rng(SEED), block_length=1)

    assert len(path) == len(bars)
    assert path[0].open == closes[0]


def test_the_rank_counts_the_paths_below() -> None:
    assert rank_of(0.1, np.array([0.0, 0.05, 0.2, 0.3])) == 0.5


def test_the_histogram_shares_add_up() -> None:
    bars = histogram_of(np.array([0.0, 0.1, 0.2, 0.3]), 2)

    assert sum(bar.share for bar in bars) == pytest.approx(1.0)


def test_the_sentence_places_the_real_backtest() -> None:
    sentence = fan_sentence(0.1, np.linspace(-0.1, 0.3, 101))

    assert sentence.startswith("Neuf chemins sur dix finissent de -8,0 % à +28,0 %")
    assert sentence.endswith("mieux que 50 % d'entre eux.")
