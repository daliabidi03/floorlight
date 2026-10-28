"""Choix des corrélations du mode Simulé : estimées sur l'historique, sinon celles par défaut."""

from dataclasses import replace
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
COPPER = Instrument(
    "HG", "Cuivre", AssetClass.COMMODITY, "CME_GLOBEX", "USD", Decimal("0.0005"), Decimal(1), ""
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


def test_a_driver_without_real_history_gets_the_defaults_and_the_estimate_is_kept() -> None:
    # L'argent n'a qu'un historique synthétique (ajouté par l'administrateur) : l'estimation
    # garde l'or et le cuivre (0,3), l'argent reçoit ses corrélations par défaut (F-MKT-17)
    with_copper = replace(inputs(estimate(["GC", "HG"], 0.3)), instruments=[GOLD, SILVER, COPPER])
    defaults = simulation_correlation(
        ["GC", "SI", "HG"], replace(with_copper, estimated_correlation=None)
    )

    matrix = simulation_correlation(["GC", "SI", "HG"], with_copper)

    assert matrix[0, 2] == 0.3  # or et cuivre : l'estimation
    np.testing.assert_allclose(matrix[1, [0, 2]], defaults[1, [0, 2]])  # argent : par défaut
    assert np.all(np.linalg.eigvalsh(matrix) > 0)
