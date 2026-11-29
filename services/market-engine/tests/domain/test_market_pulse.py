"""Pouls des marchés (EXT-243, B.2) : exemples calculés à la main, fiches F-MKT-23 à F-MKT-26."""

import pytest

from app.domain.market_pulse import (
    MarketBreadth,
    RegimeDirection,
    RegimeStrength,
    VolatilityLevel,
    market_breadth,
    market_regime,
    realized_volatility,
    trend_return,
    volatility_level,
)


class TestMarketBreadth:
    def test_counts_rises_falls_and_unchanged(self) -> None:
        breadth = market_breadth([0.012, -0.004, 0.0, 0.03, -0.01, 0.002])

        assert breadth == MarketBreadth(advancing=3, declining=2, unchanged=1)
        # 3 hausses sur 5 instruments qui ont bougé
        assert breadth.advancing_share == pytest.approx(0.6)

    def test_no_share_when_nothing_moved(self) -> None:
        assert market_breadth([0.0, 0.0]).advancing_share is None
        assert market_breadth([]).advancing_share is None


class TestRealizedVolatility:
    def test_hand_example_on_three_sessions(self) -> None:
        # Rendements +2 %, -0,9804 %, +1,9802 % ; écart-type (n - 1) 1,71504 % ; x √252 = 27,225 %
        assert realized_volatility([100, 102, 101, 103], sessions=3) == pytest.approx(
            0.2722545, abs=1e-6
        )

    def test_uses_only_the_last_sessions(self) -> None:
        closes = [50.0, 80.0, 100, 102, 101, 103]

        assert realized_volatility(closes, sessions=3) == realized_volatility(
            [100, 102, 101, 103], sessions=3
        )

    def test_needs_one_close_more_than_the_sessions(self) -> None:
        assert realized_volatility([100.0] * 20) is None
        assert realized_volatility([100.0] * 21) == pytest.approx(0.0)


class TestTrendReturn:
    def test_return_since_twenty_sessions_ago(self) -> None:
        closes = [100.0, *([101.0] * 19), 103.0]

        assert trend_return(closes) == pytest.approx(0.03)

    def test_no_trend_without_enough_history_or_a_positive_start(self) -> None:
        assert trend_return([100.0] * 20) is None
        assert trend_return([0.0, *([1.0] * 20)]) is None


class TestVolatilityLevel:
    @pytest.mark.parametrize(
        ("volatility", "level"),
        [
            (0.149, VolatilityLevel.LOW),
            (0.15, VolatilityLevel.NORMAL),
            (0.25, VolatilityLevel.NORMAL),
            (0.251, VolatilityLevel.HIGH),
            (None, None),
        ],
    )
    def test_thresholds(self, volatility: float | None, level: VolatilityLevel | None) -> None:
        assert volatility_level(volatility) is level


class TestMarketRegime:
    def test_broad_rise_and_rising_indices_make_a_strong_rising_regime(self) -> None:
        # 65 % de hausses (vote +1), indices +2,5 % en moyenne (vote +1) : score 2
        regime = market_regime(MarketBreadth(65, 35, 0), [0.03, 0.02], 0.12)

        assert regime is not None
        assert (regime.direction, regime.strength, regime.score) == (
            RegimeDirection.RISING,
            RegimeStrength.STRONG,
            2,
        )
        assert regime.volatility_level is VolatilityLevel.LOW
        assert regime.index_trend == pytest.approx(0.025)

    def test_one_vote_makes_a_moderate_regime(self) -> None:
        # 58 % de hausses : vote 0 ; indices +2,1 % : vote +1
        regime = market_regime(MarketBreadth(58, 42, 3), [0.021], 0.149)

        assert regime is not None
        assert (regime.direction, regime.strength, regime.score) == (
            RegimeDirection.RISING,
            RegimeStrength.MODERATE,
            1,
        )

    def test_opposite_votes_make_a_neutral_regime_without_strength(self) -> None:
        regime = market_regime(MarketBreadth(30, 70, 0), [0.04], 0.3)

        assert regime is not None
        assert (regime.direction, regime.strength, regime.score) == (
            RegimeDirection.NEUTRAL,
            None,
            0,
        )
        assert regime.volatility_level is VolatilityLevel.HIGH

    def test_a_broad_fall_alone_is_a_moderate_falling_regime(self) -> None:
        # Pas d'indice mesuré : la largeur vote seule (40 % de hausses tout juste : vote -1)
        regime = market_regime(MarketBreadth(40, 60, 0), [], None)

        assert regime is not None
        assert (regime.direction, regime.strength, regime.score) == (
            RegimeDirection.FALLING,
            RegimeStrength.MODERATE,
            -1,
        )
        assert regime.index_trend is None
        assert regime.volatility_level is None

    def test_no_regime_without_any_measure(self) -> None:
        assert market_regime(MarketBreadth(0, 0, 12), [], 0.2) is None

    def test_the_exact_bounds_vote(self) -> None:
        # Relecture n° 2 : 60 % de hausses tout juste vote +1, une tendance de +2 % tout juste aussi
        regime = market_regime(
            MarketBreadth(60, 40, 0), [trend_return([100.0, 102.0], 1) or 0.0], None
        )

        assert regime is not None
        assert regime.score == 2

    def test_a_fall_of_two_percent_computed_in_floats_still_votes_down(self) -> None:
        # 2,254 / 2,3 - 1 donne -0,019999999999999907 en flottants : une baisse de 2 % tout juste,
        # qui ne votait pas sans l'arrondi ; 50 % de hausses : vote 0
        trend = trend_return([2.3, 2.254], 1)
        assert trend is not None and trend > -0.02

        regime = market_regime(MarketBreadth(50, 50, 0), [trend], None)

        assert regime is not None
        assert (regime.direction, regime.score) == (RegimeDirection.FALLING, -1)
