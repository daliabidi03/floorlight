"""Corrélations d'un marché où un facteur n'a pas d'historique réel (F-MKT-17)."""

from datetime import date

import numpy as np
from numpy.testing import assert_allclose

from app.domain.correlation_completion import complete_correlation
from app.domain.correlation_defaults import is_positive_definite
from app.domain.correlation_estimate import CorrelationEstimate

# A et B ont un historique réel : corrélation estimée 0,9
ESTIMATE = CorrelationEstimate(
    drivers=["A", "B"],
    matrix=np.array([[1.0, 0.9], [0.9, 1.0]]),
    first_day=date(2024, 10, 28),
    last_day=date(2026, 10, 26),
    observations=504,
)
# Corrélations par défaut des trois facteurs (définies positives : déterminant 0,26)
DEFAULTS = np.array([[1.0, 0.3, 0.5], [0.3, 1.0, -0.5], [0.5, -0.5, 1.0]])


def test_the_estimate_is_kept_and_the_new_factor_is_attenuated_until_the_matrix_is_valid() -> None:
    # Avec C à +0,5 de A et -0,5 de B, le déterminant vaut 0,19 - 0,95·s² (s : part gardée) :
    # positif seulement si s < 0,447. Par pas de 5 % depuis 1, le premier s qui convient est 0,40.
    completed = complete_correlation(["A", "B", "C"], ESTIMATE, DEFAULTS)

    assert_allclose(completed, [[1.0, 0.9, 0.2], [0.9, 1.0, -0.2], [0.2, -0.2, 1.0]], atol=1e-12)
    assert is_positive_definite(completed)


def test_compatible_defaults_are_kept_whole() -> None:
    weak = np.array([[1.0, 0.3, 0.1], [0.3, 1.0, 0.1], [0.1, 0.1, 1.0]])

    completed = complete_correlation(["A", "B", "C"], ESTIMATE, weak)

    assert_allclose(completed[:2, 2], [0.1, 0.1])
    assert completed[0, 1] == 0.9


def test_the_order_of_the_drivers_is_followed() -> None:
    completed = complete_correlation(
        ["C", "B", "A"], ESTIMATE, DEFAULTS[np.ix_([2, 1, 0], [2, 1, 0])]
    )

    assert completed[1, 2] == 0.9  # B et A
    assert_allclose(completed[0, 1:], [-0.2, 0.2])  # C et B, C et A
