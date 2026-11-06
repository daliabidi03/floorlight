"""Juger une probabilité, à la main (F-ACT-09)."""

import numpy as np
import pytest

from app.domain.calibration import brier_score, calibration_curve


def test_the_brier_score_by_hand() -> None:
    """Annoncés à 0,1 et 0,4, le second sinistré : (0,01 + 0,36) / 2 = 0,185."""
    assert brier_score(np.array([0.0, 1.0]), np.array([0.1, 0.4])) == pytest.approx(0.185)


def test_a_perfect_forecast_has_no_error() -> None:
    assert brier_score(np.array([0.0, 1.0]), np.array([0.0, 1.0])) == 0


def test_the_calibration_by_hand() -> None:
    """Quatre contrats, deux tranches : annoncés 0,15 et 0,65, observés 0 et 1 sur 2."""
    curve = calibration_curve(
        np.array([0.0, 0.0, 1.0, 0.0]), np.array([0.1, 0.2, 0.6, 0.7]), bins=2
    )

    assert curve.predicted == pytest.approx([0.15, 0.65])
    assert curve.observed == pytest.approx([0.0, 0.5])
