"""Choix des corrélations du mode Simulé : estimées sur l'historique, sinon celles par défaut."""

from datetime import date
from decimal import Decimal

import numpy as np

from app.domain.correlation_estimate import CorrelationEstimate
from app.domain.instrument import AssetClass, Instrument
from app.services.simulation_factory import SimulationInputs, simulation_correlation

GOLD = Instrument(
    "GC", "Or", AssetClass.COMMODITY, "CME_GLOBEX", "USD", Decimal("0.1"), Decimal(1), ""
)
SILVER = Instrument(
    "SI", "Argent", AssetClass.COMMODITY, "CME_GLOBEX", "USD", Decimal("0.005"), Decimal(1), ""
)


def inputs(estimate: CorrelationEstimate | None) -> SimulationInputs:
    return SimulationInputs(
        instruments=[GOLD, SILVER],
        markets={},
        parameters={},
        curves={},
        curve_parameters={},
        starting_prices={},
        estimated_correlation=estimate,
    )


def estimate(drivers: list[str], correlation: float) -> CorrelationEstimate:
    matrix = np.array([[1.0, correlation], [correlation, 1.0]])
    return CorrelationEstimate(drivers, matrix, date(2024, 10, 4), date(2026, 10, 26), 504)


def test_the_estimate_from_the_real_history_is_used_when_it_covers_every_driver() -> None:
    matrix = simulation_correlation(["SI", "GC"], inputs(estimate(["GC", "SI"], 0.62)))

    np.testing.assert_allclose(matrix, [[1, 0.62], [0.62, 1]])


def test_without_estimate_the_default_correlations_apply() -> None:
    matrix = simulation_correlation(["GC", "SI"], inputs(None))

    np.testing.assert_allclose(matrix, [[1, 0.75], [0.75, 1]])  # or et argent, par défaut


def test_an_estimate_missing_a_driver_falls_back_to_the_defaults() -> None:
    matrix = simulation_correlation(["GC", "SI"], inputs(estimate(["GC", "HG"], 0.3)))

    np.testing.assert_allclose(matrix, [[1, 0.75], [0.75, 1]])
