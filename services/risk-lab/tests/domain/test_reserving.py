"""Le provisionnement, calculé à la main sur un petit triangle (F-ACT-10 à 12)."""

import numpy as np
import pytest

from app.domain.reserving import (
    actual_next_diagonal,
    bornhuetter_ferguson,
    chain_ladder,
    development_factors,
    latest_of,
    next_diagonal_of_bornhuetter_ferguson,
    next_diagonal_of_chain_ladder,
    synthetic_triangle,
    without_last_diagonal,
)
from app.ml.reserving import TriangleCode, load_triangle

NAN = np.nan
TRIANGLE = np.array(
    [
        [100.0, 150.0, 165.0],
        [110.0, 168.0, NAN],
        [120.0, NAN, NAN],
    ]
)


def test_the_factors_by_hand() -> None:
    """(150 + 168) / (100 + 110) = 1,5143 ; 165 / 150 = 1,1."""
    assert development_factors(TRIANGLE) == pytest.approx([318 / 210, 1.1])


def test_the_latest_diagonal() -> None:
    assert latest_of(TRIANGLE).tolist() == [165.0, 168.0, 120.0]


def test_chain_ladder_by_hand() -> None:
    """168 x 1,1 = 184,8 ; 120 x 1,5143 x 1,1 = 199,886 ; provision 0 + 16,8 + 79,886."""
    ladder = chain_ladder(TRIANGLE)

    assert ladder.ultimates == pytest.approx([165.0, 184.8, 120 * 318 / 210 * 1.1])
    assert ladder.reserves == pytest.approx([0.0, 16.8, 120 * 318 / 210 * 1.1 - 120])
    assert ladder.total_reserve == pytest.approx(96.6857, abs=1e-3)


@pytest.mark.parametrize(
    ("code", "expected"),
    [
        (TriangleCode.RAA, 52_135.23),
        (TriangleCode.GENINS, 18_680_856.0),
    ],
)
def test_chain_ladder_gives_the_published_reserves(code: TriangleCode, expected: float) -> None:
    """Les deux valeurs de référence de T. Mack (1993), recalculées sans le paquet."""
    assert chain_ladder(load_triangle(code).values).total_reserve == pytest.approx(expected, abs=1)


def test_bornhuetter_ferguson_by_hand() -> None:
    """Année 3 : rapport total 1,6657, reste à voir 1 - 1 / 1,6657 = 39,97 % de 200, soit 79,93."""
    reserves = bornhuetter_ferguson(TRIANGLE, 200.0)

    assert reserves[0] == pytest.approx(0.0)
    assert reserves[1] == pytest.approx(200 * (1 - 1 / 1.1))
    assert reserves[2] == pytest.approx(200 * (1 - 1 / (318 / 210 * 1.1)))


def test_the_last_diagonal_is_hidden_as_a_year_earlier() -> None:
    earlier = without_last_diagonal(TRIANGLE)

    assert latest_of(earlier[:2]).tolist() == [150.0, 110.0]
    assert np.isnan(earlier[2]).all()


def test_the_backtest_by_hand() -> None:
    """Un an plus tôt : 100 devient 150 (1,5). L'année 2 devait gagner 110 x 0,5 = 55 ; 58 réels."""
    earlier = without_last_diagonal(TRIANGLE)

    assert next_diagonal_of_chain_ladder(earlier) == pytest.approx(55.0)
    assert actual_next_diagonal(TRIANGLE) == pytest.approx(58.0)


def test_the_backtest_of_the_a_priori_by_hand() -> None:
    """Part connue à 12 mois : 1 / 1,5 ; à 24 : 1. L'a priori 200 gagne 200 / 3."""
    earlier = without_last_diagonal(TRIANGLE)

    assert next_diagonal_of_bornhuetter_ferguson(earlier, 200.0) == pytest.approx(200 / 3)


def test_the_synthetic_triangle_is_reproducible_and_grows() -> None:
    first = synthetic_triangle(7)
    second = synthetic_triangle(7)

    assert np.array_equal(first, second, equal_nan=True)
    assert np.isnan(first[-1, 1:]).all()
    line = first[0]
    assert (np.diff(line[~np.isnan(line)]) >= 0).all()
