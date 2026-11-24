"""Résumé des marchés (ADR-022, F-MKT-19 à F-MKT-22) : chaque mesure sur un exemple calculé à la
main."""

import math
from datetime import date, timedelta
from decimal import Decimal

import pytest

from app.domain.instrument import AssetClass, Instrument
from app.domain.market_overview import (
    DailyBar,
    OverviewPeriod,
    RankedInstrument,
    Ranking,
    change_since,
    downsample,
    is_publicly_displayable,
    period_statistics,
    rank,
    relative_volume,
)
from app.domain.quote_route import QuoteProvider, QuoteRoute

START = date(2026, 1, 5)


def bars(closes: list[float], volumes: list[float] | None = None) -> list[DailyBar]:
    """Séances successives ; plus haut et plus bas à ±1 de la clôture."""
    volumes = volumes or [1_000.0] * len(closes)
    return [
        DailyBar(START + timedelta(days=index), close, close + 1, close - 1, volume)
        for index, (close, volume) in enumerate(zip(closes, volumes, strict=True))
    ]


class TestPeriodStatistics:
    def test_one_day_compares_the_last_close_to_the_day_before(self) -> None:
        # 100 la veille, 103 aujourd'hui : +3 % ; amplitude (104 - 102) / 100 = 2 %
        statistics = period_statistics(bars([98, 100, 103]), OverviewPeriod.ONE_DAY)

        assert statistics is not None
        assert statistics.start_close == 100
        assert statistics.end_close == 103
        assert statistics.change_ratio == pytest.approx(0.03)
        assert statistics.volatility == pytest.approx(0.02)
        assert statistics.is_shorter_than_period is False

    def test_one_week_starts_from_the_close_before_its_five_sessions(self) -> None:
        # Sept séances : la semaine part de la 2e (100) et finit à la 7e (110) : +10 %
        statistics = period_statistics(
            bars([90, 100, 101, 102, 104, 108, 110]), OverviewPeriod.ONE_WEEK
        )

        assert statistics is not None
        assert statistics.start_day == START + timedelta(days=1)
        assert statistics.change_ratio == pytest.approx(0.10)

    def test_the_volatility_of_a_period_is_annualized(self) -> None:
        # Rendements +10 %, -10 % : écart-type (n - 1) = √(2 x 0,1² / 1) = 0,141421 ; x √252
        statistics = period_statistics(bars([100, 110, 99]), OverviewPeriod.ONE_MONTH)

        assert statistics is not None
        assert statistics.volatility == pytest.approx(0.141421356 * math.sqrt(252), rel=1e-6)

    def test_a_history_shorter_than_the_period_starts_at_its_first_session(self) -> None:
        statistics = period_statistics(bars([50, 55, 60]), OverviewPeriod.ONE_YEAR)

        assert statistics is not None
        assert statistics.start_close == 50
        assert statistics.change_ratio == pytest.approx(0.2)
        assert statistics.is_shorter_than_period is True

    def test_since_start_spans_the_whole_history_without_activity(self) -> None:
        statistics = period_statistics(bars([40, 60, 50, 80]), OverviewPeriod.SINCE_START)

        assert statistics is not None
        assert statistics.change_ratio == pytest.approx(1.0)
        assert statistics.relative_volume is None
        assert statistics.is_shorter_than_period is False

    def test_no_statistics_without_two_sessions_or_with_a_zero_start(self) -> None:
        assert period_statistics(bars([100]), OverviewPeriod.ONE_DAY) is None
        assert period_statistics(bars([0, 5]), OverviewPeriod.ONE_DAY) is None


class TestRelativeVolume:
    def test_the_recent_volume_is_compared_to_the_sixty_sessions_before(self) -> None:
        # 60 séances à 1 000, puis 2 séances à 3 000 et 1 000 : moyenne 2 000 / 1 000 = 2,0
        history = bars([100.0] * 62, [1_000.0] * 60 + [3_000.0, 1_000.0])

        assert relative_volume(history, period_sessions=2) == pytest.approx(2.0)

    def test_only_the_sixty_sessions_just_before_count(self) -> None:
        # 10 très vieilles séances à 9 000, puis 60 à 500 et une séance à 1 000 : 1 000 / 500 = 2
        history = bars([100.0] * 71, [9_000.0] * 10 + [500.0] * 60 + [1_000.0])

        assert relative_volume(history, period_sessions=1) == pytest.approx(2.0)

    def test_the_session_in_progress_is_never_compared_to_whole_sessions(self) -> None:
        # AUD-03 : 60 séances à 1 000, une séance terminée à 3 000, puis la séance en cours à 200
        # (partielle). Sur 2 séances : seule la séance terminée compte, 3 000 / 1 000 = 3,0 ; sur
        # 1 jour, pendant la séance : aucune mesure, jamais 200 / 1 000 = 0,2
        history = bars([100.0] * 62, [1_000.0] * 60 + [3_000.0, 200.0])
        today = history[-1].day

        assert relative_volume(history, 2, session_in_progress=today) == pytest.approx(3.0)
        assert relative_volume(history, 1, session_in_progress=today) is None
        # Séance passée : elle compte, 200 / ((59 fois 1 000 + 3 000) / 60)
        assert relative_volume(history, 1, session_in_progress=None) == pytest.approx(
            200 / (62_000 / 60)
        )

    def test_a_synthetic_history_without_volume_is_not_a_habit(self) -> None:
        # GSPTSE le 24/11 : 52 séances synthétiques (volume 0), puis 8 réelles à 300 et une à 400.
        # La moyenne des 60 d'avant (40) donnait 10 ; 8 séances publiées ne font pas une habitude
        history = bars([100.0] * 61, [0.0] * 52 + [300.0] * 8 + [400.0])
        assert relative_volume(history, 1) is None
        # 20 séances publiées suffisent : 400 / 300
        longer = bars([100.0] * 61, [0.0] * 40 + [300.0] * 20 + [400.0])
        assert relative_volume(longer, 1) == pytest.approx(400 / 300)

    def test_no_activity_without_published_volume(self) -> None:
        assert relative_volume(bars([1.0, 1.1, 1.2], [0.0, 0.0, 0.0]), period_sessions=1) is None
        assert relative_volume(bars([1.0]), period_sessions=1) is None


def test_change_since_a_start_close() -> None:
    assert change_since(200, 150) == pytest.approx(-0.25)
    assert change_since(0, 150) is None


RANKED = (
    RankedInstrument("AAA", 0.05, 0.30, 1.5),
    RankedInstrument("BBB", -0.08, 0.60, None),
    RankedInstrument("CCC", 0.0, None, 3.0),
    RankedInstrument("DDD", 0.05, 0.10, 0.8),
    RankedInstrument("EEE", -0.02, 0.45, 1.1),
)


class TestRank:
    def test_gainers_rise_strictly_and_ties_follow_the_symbol(self) -> None:
        assert [item.symbol for item in rank(RANKED, Ranking.GAINERS, 5)] == ["AAA", "DDD"]

    def test_losers_fall_strictly_from_the_strongest_fall(self) -> None:
        assert [item.symbol for item in rank(RANKED, Ranking.LOSERS, 5)] == ["BBB", "EEE"]

    def test_most_active_skips_instruments_without_volume(self) -> None:
        ranked = rank(RANKED, Ranking.MOST_ACTIVE, 2)
        assert [item.symbol for item in ranked] == ["CCC", "AAA"]

    def test_most_volatile_skips_instruments_without_volatility(self) -> None:
        ranked = rank(RANKED, Ranking.MOST_VOLATILE, 5)
        assert [item.symbol for item in ranked] == ["BBB", "EEE", "AAA", "DDD"]


def instrument(route: QuoteRoute | None) -> Instrument:
    return Instrument(
        symbol="TEST",
        name="Test",
        asset_class=AssetClass.EQUITY,
        market_code="NASDAQ",
        currency="USD",
        tick_size=Decimal("0.01"),
        lot_size=Decimal("1"),
        description="Instrument de test",
        quote_route=route,
    )


def test_a_visitor_sees_simulated_and_official_curve_prices_only() -> None:
    assert is_publicly_displayable(instrument(None))
    assert is_publicly_displayable(instrument(QuoteRoute(QuoteProvider.OFFICIAL_CURVE, "UST")))
    assert not is_publicly_displayable(instrument(QuoteRoute(QuoteProvider.YAHOO_FINANCE, "KO")))
    assert not is_publicly_displayable(instrument(QuoteRoute(QuoteProvider.BCT, "USD")))


def test_downsample_keeps_the_first_and_last_points() -> None:
    points = list(range(121))

    sampled = downsample(points, 5)

    assert sampled == [0, 30, 60, 90, 120]
    assert downsample([1, 2, 3], 5) == [1, 2, 3]
