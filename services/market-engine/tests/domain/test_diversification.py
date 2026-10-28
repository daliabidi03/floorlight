"""Score de diversification (F-RSK-12), sur des exemples calculés à la main (docs/formules.md)."""

import pytest

from app.domain.diversification import (
    DiversificationLevel,
    average_correlation,
    diversification_score,
)


def test_three_positions_in_two_classes_with_a_low_correlation() -> None:
    # Parts 50 %, 30 %, 20 % : HHI 0,38, soit 2,6316 positions → 50 x 0,26316 = 13,158
    # Actions et obligations : 25 x 1 / 3 = 8,333
    # Corrélations 0,5 ; 0,1 ; -0,2 : moyenne 0,1333 → 25 x 0,8667 = 21,667 ; total 43,158 → 43
    mean = average_correlation([[1.0, 0.5, 0.1], [0.5, 1.0, -0.2], [0.1, -0.2, 1.0]])
    assert mean == pytest.approx(0.133333, abs=1e-6)

    score = diversification_score([5_000.0, 3_000.0, 2_000.0], ["EQUITY", "EQUITY", "BOND"], mean)

    assert score is not None
    assert score.positions_points == pytest.approx(13.158, abs=1e-3)
    assert score.classes_points == pytest.approx(8.333, abs=1e-3)
    assert score.correlation_points == pytest.approx(21.667, abs=1e-3)
    assert score.score == 43
    assert score.level is DiversificationLevel.MEDIUM


def test_one_position_is_barely_diversified() -> None:
    # Une position : 50 x 1 / 10 = 5 ; une classe : 0 ; pas de paire : 0 → 5, faible
    score = diversification_score([10_000.0], ["EQUITY"], None)

    assert score is not None
    assert score.score == 5
    assert score.level is DiversificationLevel.LOW


def test_a_broad_uncorrelated_portfolio_scores_high() -> None:
    # Dix positions égales (50) dans les quatre classes (25), corrélation moyenne négative (25)
    classes = ["EQUITY"] * 4 + ["BOND"] * 2 + ["COMMODITY"] * 2 + ["FOREX"] * 2
    score = diversification_score([1_000.0] * 10, classes, -0.1)

    assert score is not None
    assert score.score == 100
    assert score.level is DiversificationLevel.HIGH


def test_no_position_has_no_score_and_unknown_correlations_are_skipped() -> None:
    assert diversification_score([], [], None) is None
    assert average_correlation([[1.0, None], [None, None]]) is None
