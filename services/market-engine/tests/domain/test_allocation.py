"""Répartition, zones, ratio de diversification, corrélations principales (EXT-143)."""

import math

import numpy as np
import pytest

from app.domain.allocation import (
    AllocationDimension,
    AllocationItem,
    allocations,
    diversification_ratio,
    exposure_currency,
    top_correlations,
)
from app.domain.geographic_zones import GeographicZone, zone_of
from app.domain.instrument import AssetClass

TECH = ("INFORMATION_TECHNOLOGY", "Technologies de l'information")
APPLE = AllocationItem(
    "AAPL", 600.0, ("EQUITY", "Actions"), TECH, ("NORTH_AMERICA", "Amérique du Nord"), "USD"
)
BUND = AllocationItem(
    "BUND",
    300.0,
    ("BOND", "Obligations"),
    ("NOT_EQUITY", "Hors actions"),
    ("EUROPE", "Europe"),
    "EUR",
)


def weights(dimension: AllocationDimension) -> dict[str, float]:
    groups = {group.dimension: group for group in allocations([APPLE, BUND], 100.0, "EUR")}
    return {line.label: round(line.weight, 6) for line in groups[dimension].lines}


def test_each_dimension_adds_up_to_the_whole_portfolio_by_hand() -> None:
    # 600 + 300 + 100 de liquidités = 1 000
    assert weights(AllocationDimension.INSTRUMENT) == {"AAPL": 0.6, "BUND": 0.3, "Liquidités": 0.1}
    assert weights(AllocationDimension.SECTOR) == {
        "Technologies de l'information": 0.6,
        "Hors actions": 0.3,
        "Liquidités": 0.1,
    }
    # Les liquidités sont dans la devise du portefeuille : l'euro
    assert weights(AllocationDimension.CURRENCY) == {"USD": 0.6, "EUR": 0.4}
    for dimension in AllocationDimension:
        assert sum(weights(dimension).values()) == pytest.approx(1.0)


def test_the_heaviest_line_comes_first() -> None:
    groups = allocations([BUND, APPLE], 0.0, "EUR")
    assert all(
        group.lines[0].key in {"AAPL", "EQUITY", TECH[0], "NORTH_AMERICA", "USD"}
        for group in groups
    )


def test_an_empty_portfolio_has_no_allocation() -> None:
    assert allocations([], 0.0, "EUR") == []


def test_two_uncorrelated_assets_in_equal_parts_give_root_two_by_hand() -> None:
    # volatilités 0,011547 chacune ; le portefeuille (1, 0, 0, -1) % : 0,008165 ; ratio = √2
    first = np.array([0.01, -0.01, 0.01, -0.01])
    second = np.array([0.01, 0.01, -0.01, -0.01])

    ratio = diversification_ratio([500.0, 500.0], np.column_stack([first, second]))

    assert ratio == pytest.approx(math.sqrt(2))


def test_identical_assets_do_not_diversify() -> None:
    returns = np.array([0.01, -0.02, 0.03, -0.01])

    assert diversification_ratio([300.0, 700.0], np.column_stack([returns, returns])) == (
        pytest.approx(1.0)
    )
    assert diversification_ratio([1000.0], returns.reshape(-1, 1)) is None


def test_the_most_correlated_pairs_first() -> None:
    matrix: list[list[float | None]] = [[1.0, 0.2, 0.9], [0.2, 1.0, None], [0.9, None, 1.0]]

    pairs = top_correlations(["A", "B", "C"], matrix)

    assert [(pair.first, pair.second, pair.correlation) for pair in pairs] == [
        ("A", "C", 0.9),
        ("A", "B", 0.2),
    ]


def test_zones_follow_the_class_then_the_country_of_the_place() -> None:
    assert zone_of(AssetClass.EQUITY, "NYSE") is GeographicZone.NORTH_AMERICA
    assert zone_of(AssetClass.EQUITY, "BVMT") is GeographicZone.AFRICA_MIDDLE_EAST
    assert zone_of(AssetClass.BOND, "BONDS_EUR") is GeographicZone.EUROPE
    assert zone_of(AssetClass.FOREX, "FOREX") is GeographicZone.GLOBAL
    assert zone_of(AssetClass.COMMODITY, "CME_GLOBEX") is GeographicZone.GLOBAL
    # Une place inconnue n'est jamais devinée
    assert zone_of(AssetClass.EQUITY, "NOWHERE") is GeographicZone.OTHER


def test_a_currency_pair_exposes_to_its_base_currency() -> None:
    assert exposure_currency("EURUSD", is_currency_pair=True, currency="USD") == "EUR"
    assert exposure_currency("AAPL", is_currency_pair=False, currency="USD") == "USD"
