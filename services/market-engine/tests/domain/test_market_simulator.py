"""Simulateur de marché : places fermées immobiles, obligations sur la courbe, reproductibilité."""

from datetime import UTC, date, datetime
from decimal import Decimal

import numpy as np
import pytest

from app.domain.bond_pricing import FixedRateBond, clean_price
from app.domain.correlation_defaults import (
    default_correlation,
    is_positive_definite,
    shrink_until_positive_definite,
)
from app.domain.instrument import AssetClass
from app.domain.market_simulator import (
    BondModel,
    CurveDynamics,
    CurveState,
    DiffusionModel,
    MarketSimulator,
    MeanRevertingModel,
    SimulatedInstrument,
    curve_driver,
)
from app.domain.price_models import nelson_siegel_yield
from app.domain.quote import SessionStatistics, round_to_tick, tick_volume

NOW = datetime(2026, 10, 27, 14, tzinfo=UTC)
NYSE_SECONDS_PER_YEAR = 5_896_800.0
TREASURY = FixedRateBond(0.0425, date(2035, 11, 15), 2)
DRIVERS = [
    "KO",
    "GC",
    curve_driver("USD", "LEVEL"),
    curve_driver("USD", "SLOPE"),
    curve_driver("USD", "CURVATURE"),
]
USD_CURVE = CurveDynamics(
    currency="USD",
    decay_time=1.8,
    mean_reversion=0.5,
    long_term_factors=(0.053, -0.012, 0.0),
    factor_volatilities=(0.008, 0.010, 0.015),
    trading_seconds_per_year=NYSE_SECONDS_PER_YEAR,
)


def build_simulator(seed: int = 42) -> MarketSimulator:
    instruments = [
        SimulatedInstrument(
            "KO", DiffusionModel(0.06, 0.19, 0.5, -0.04, 0.06), NYSE_SECONDS_PER_YEAR
        ),
        SimulatedInstrument("GC", MeanRevertingModel(1.0, 4074.4, 0.25), NYSE_SECONDS_PER_YEAR),
        SimulatedInstrument("UST-2035", BondModel(TREASURY, "USD", 0.0), NYSE_SECONDS_PER_YEAR),
    ]
    return MarketSimulator(
        instruments=instruments,
        curves=[USD_CURVE],
        curve_states={"USD": CurveState(0.053194, -0.011729, -0.00003)},
        drivers=DRIVERS,
        correlation=np.eye(len(DRIVERS)),
        prices={"KO": 91.18, "GC": 4074.4, "UST-2035": 94.437},
        random=np.random.default_rng(seed),
    )


def test_only_instruments_whose_market_is_open_move() -> None:
    simulator = build_simulator()

    moved = simulator.step(NOW, 1.0, lambda symbol: symbol == "KO")

    assert set(moved) == {"KO"}
    assert simulator.prices["GC"] == 4074.4
    assert simulator.curve_states["USD"] == CurveState(0.053194, -0.011729, -0.00003)


def test_a_bond_is_priced_on_the_simulated_curve_of_its_currency() -> None:
    simulator = build_simulator()

    moved = simulator.step(NOW, 1.0, lambda _symbol: True)

    state = simulator.curve_states["USD"]
    expected = clean_price(
        TREASURY,
        NOW.date(),
        lambda maturity: nelson_siegel_yield(maturity, *state.as_tuple(), 1.8),
    )
    assert moved["UST-2035"] == pytest.approx(expected)
    assert 85 < moved["UST-2035"] < 105


def test_the_same_seed_gives_the_same_prices() -> None:
    first, second = build_simulator(seed=7), build_simulator(seed=7)

    for _ in range(50):
        first.step(NOW, 1.0, lambda _symbol: True)
        second.step(NOW, 1.0, lambda _symbol: True)

    assert first.prices == second.prices


def test_one_second_of_session_moves_a_stock_by_about_a_tick() -> None:
    # Volatilité de 19 %/an sur 5 896 800 s de séance : 0,19·√dt ≈ 0,0078 % par seconde,
    # soit environ 0,7 centime sur 91 USD.
    simulator = build_simulator()
    moves = []
    for _ in range(2_000):
        before = simulator.prices["KO"]
        simulator.step(NOW, 1.0, lambda symbol: symbol == "KO")
        moves.append(simulator.prices["KO"] - before)

    assert float(np.std(moves)) == pytest.approx(
        91.18 * 0.19 / np.sqrt(NYSE_SECONDS_PER_YEAR), rel=0.15
    )


def test_a_driver_without_correlation_is_refused() -> None:
    with pytest.raises(ValueError, match="CURVE-USD-SLOPE"):
        MarketSimulator(
            instruments=build_simulator().instruments,
            curves=[USD_CURVE],
            curve_states={"USD": CurveState(0.05, -0.01, 0.0)},
            drivers=["KO", "GC", curve_driver("USD", "LEVEL")],
            correlation=np.eye(3),
            prices={},
            random=np.random.default_rng(0),
        )


class TestDefaultCorrelations:
    def test_known_pairs_and_the_equity_rule(self) -> None:
        drivers = ["KO", "JPM", "TTE", "GC", "SI", "EURUSD", "USDCHF"]
        classes = {
            "KO": AssetClass.EQUITY,
            "JPM": AssetClass.EQUITY,
            "TTE": AssetClass.EQUITY,
            "GC": AssetClass.COMMODITY,
            "SI": AssetClass.COMMODITY,
            "EURUSD": AssetClass.FOREX,
            "USDCHF": AssetClass.FOREX,
        }
        markets = {"KO": "NYSE", "JPM": "NYSE", "TTE": "EURONEXT_PARIS"}

        matrix = default_correlation(drivers, classes, markets)

        assert matrix[0, 1] == pytest.approx(0.45)  # deux actions du NYSE
        assert matrix[0, 2] == pytest.approx(0.30)  # NYSE et Euronext Paris
        assert matrix[3, 4] == pytest.approx(0.75)  # or et argent
        assert matrix[5, 6] == pytest.approx(-0.80)  # EUR/USD et USD/CHF
        assert matrix[0, 3] == 0.0
        assert is_positive_definite(matrix)

    def test_regions_indices_and_the_tunis_market(self) -> None:
        drivers = ["SAP", "TTE", "SX5E", "SPX", "KO", "TUNINDEX", "7203"]
        classes = {
            "SAP": AssetClass.EQUITY,
            "TTE": AssetClass.EQUITY,
            "KO": AssetClass.EQUITY,
            "7203": AssetClass.EQUITY,
            "SX5E": AssetClass.INDEX,
            "SPX": AssetClass.INDEX,
            "TUNINDEX": AssetClass.INDEX,
        }
        markets = {
            "SAP": "XETRA",
            "TTE": "EURONEXT_PARIS",
            "SX5E": "XETRA",
            "SPX": "NYSE",
            "KO": "NYSE",
            "TUNINDEX": "BVMT",
            "7203": "TSE",
        }

        matrix = default_correlation(drivers, classes, markets)

        assert matrix[0, 1] == pytest.approx(0.40)  # Francfort et Paris : même région
        assert matrix[1, 2] == pytest.approx(0.70)  # Euro Stoxx 50 et une action européenne
        assert matrix[2, 3] == pytest.approx(0.60)  # Euro Stoxx 50 et S&P 500 : paire connue
        assert matrix[3, 4] == pytest.approx(0.70)  # S&P 500 et Coca-Cola
        assert matrix[0, 6] == pytest.approx(0.30)  # Europe et Asie
        assert matrix[5, 3] == pytest.approx(0.10)  # TUNINDEX et le reste du monde
        assert is_positive_definite(matrix)

    def test_an_impossible_matrix_is_shrunk_toward_independence(self) -> None:
        impossible = np.array([[1.0, 0.9, 0.9], [0.9, 1.0, -0.9], [0.9, -0.9, 1.0]])

        shrunk = shrink_until_positive_definite(impossible)

        assert is_positive_definite(shrunk)
        assert np.sign(shrunk) == pytest.approx(np.sign(impossible))
        assert np.diag(shrunk) == pytest.approx(np.ones(3))


class TestQuotes:
    @pytest.mark.parametrize(
        ("price", "tick", "expected"),
        [
            (91.234999, "0.01", "91.23"),
            (91.235, "0.01", "91.24"),  # égalité : vers le pair (…24)
            (91.225, "0.01", "91.22"),  # égalité : vers le pair (…22)
            (54.5074, "0.005", "54.505"),
            (6.66124, "0.0005", "6.6610"),
            (157.8884, "0.001", "157.888"),
        ],
    )
    def test_prices_are_rounded_to_the_tick_half_to_even(
        self, price: float, tick: str, expected: str
    ) -> None:
        assert round_to_tick(price, Decimal(tick)) == Decimal(expected)

    def test_session_statistics_follow_the_high_the_low_and_the_volume(self) -> None:
        session = SessionStatistics.opening(Decimal("91.18"), Decimal("91.20"), 100)

        session = session.after(Decimal("91.50"), 50).after(Decimal("90.90"), 25)

        assert session == SessionStatistics(
            previous_close=Decimal("91.18"),
            open=Decimal("91.20"),
            high=Decimal("91.50"),
            low=Decimal("90.90"),
            volume=175,
        )

    def test_tick_volume_is_the_share_of_the_average_daily_volume(self) -> None:
        # 16 772 377 titres par séance de 23 400 s ; tick d'1 s, sans aléa (Z tel que le
        # facteur vaille 1 : Z = s/2 = 0,25) : 16 772 377 / 23 400 = 716,77 → 717.
        assert tick_volume(16_772_377, 23_400, 1.0, 0.25) == 717

    def test_no_volume_without_an_average_daily_volume(self) -> None:
        # Devises : pas de volume centralisé (marché de gré à gré).
        assert tick_volume(0, 86_400, 1.0, 1.3) == 0
