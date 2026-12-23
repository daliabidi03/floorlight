"""Pouls des marchés du Command Center (EXT-243, B.2) : ce que le service rassemble, sur des mesures
connues, sans base de données."""

from dataclasses import replace
from datetime import UTC, date, datetime, timedelta

import pytest

from app.domain.engine_settings import MarketMode
from app.domain.instrument import AssetClass
from app.domain.macro import Zone
from app.domain.market_overview import OverviewPeriod
from app.domain.market_pulse import RegimeDirection, RegimeStrength
from app.services.economic_calendar_service import EconomicCalendar
from app.services.economic_calendar_sources import EconomicEvent, EventCategory
from app.services.market_overview_service import (
    DayMoves,
    ItemKind,
    MarketSummary,
    OverviewItem,
    OverviewPoint,
)
from app.services.market_pulse_service import MarketPulseService

NOW = datetime(2026, 11, 27, 15, 0, tzinfo=UTC)
LAST_DAY = date(2026, 11, 27)


def item(
    symbol: str, change_ratio: float | None, closes: list[float] | None = None
) -> OverviewItem:
    series = closes or []
    points = [
        OverviewPoint(
            datetime.combine(
                LAST_DAY - timedelta(days=len(series) - 1 - index), datetime.min.time(), UTC
            ),
            close,
        )
        for index, close in enumerate(series)
    ]
    return OverviewItem(
        symbol=symbol,
        name=f"Nom de {symbol}",
        kind=ItemKind.INSTRUMENT,
        asset_class=AssetClass.INDEX,
        market_code="NYSE",
        unit="USD",
        is_restricted=False,
        provider=None,
        last_value=closes[-1] if closes else 100.0,
        last_day=LAST_DAY,
        change_ratio=change_ratio,
        points=points,
    )


def rising(start: float, end: float) -> list[float]:
    """22 clôtures, de `start` à `end` en ligne droite."""
    return [start + (end - start) * index / 21 for index in range(22)]


class FakeOverview:
    def __init__(self, moves: list[OverviewItem]) -> None:
        self.moves = moves

    def summary(self, period: OverviewPeriod, is_public: bool) -> MarketSummary:
        assert not is_public
        if period is OverviewPeriod.ONE_DAY:
            indices = [
                item("SPX", 0.004),
                item("SX5E", 0.011),
                item("CAC40", 0.013),
                item("TUNINDEX", 0.0008),
            ]
        else:
            indices = [
                item("SPX", None, rising(100, 103)),
                item("SX5E", None, rising(100, 102)),
                item("CAC40", None, rising(100, 104)),
                # Le TUNINDEX simulé chute : il ne vote pas
                item("TUNINDEX", None, rising(100, 80)),
            ]
        return MarketSummary(period=period, measured_at=NOW, indices=indices, indicators=[])

    def day_moves(self) -> DayMoves:
        return DayMoves(items=self.moves, measured_at=NOW, followed=998)


class FakeCalendar:
    def upcoming(self, days: int) -> EconomicCalendar:
        def event(title: str, day: date, hour: int | None = None) -> EconomicEvent:
            starts_at = (
                None
                if hour is None
                else datetime.combine(day, datetime.min.time(), UTC).replace(hour=hour)
            )
            return EconomicEvent(
                "ECB_CALENDAR",
                title,
                Zone.EUROZONE,
                EventCategory.CENTRAL_BANK,
                title,
                day,
                starts_at,
            )

        return EconomicCalendar(
            [
                event("Hier", LAST_DAY - timedelta(days=1), 9),
                event("Sans heure", LAST_DAY),
                event("Ce matin", LAST_DAY, 8),
                event("Demain", LAST_DAY + timedelta(days=1), 13),
                event("Plus tard", LAST_DAY + timedelta(days=5)),
            ],
            [],
            (),
        )


def service(
    moves: list[OverviewItem], mode: MarketMode = MarketMode.REAL_DELAYED
) -> MarketPulseService:
    return MarketPulseService(FakeOverview(moves), FakeCalendar(), lambda: NOW, lambda: mode)  # type: ignore[arg-type]


def test_gathers_the_four_indices_with_their_twenty_sessions() -> None:
    pulse = service([item("A", 0.01)]).pulse()

    assert [index.day.symbol for index in pulse.indices] == ["SPX", "SX5E", "CAC40", "TUNINDEX"]
    # 22 clôtures relevées : les 21 dernières, soit 20 séances et la clôture d'avant
    assert [len(index.closes) for index in pulse.indices] == [21, 21, 21, 21]
    assert pulse.instruments_followed == 998


def test_the_regime_votes_with_the_breadth_and_the_real_indices_only() -> None:
    moves = [item(f"H{index}", 0.01) for index in range(7)] + [
        item(f"B{index}", -0.01) for index in range(3)
    ]

    pulse = service(moves).pulse()

    assert pulse.breadth.advancing_share == pytest.approx(0.7)
    assert pulse.regime is not None
    # Tendance moyenne de SPX, SX5E et CAC40 sur 20 séances : le TUNINDEX simulé n'entre pas
    assert pulse.regime.index_trend is not None
    assert pulse.regime.index_trend > 0.02
    assert (pulse.regime.direction, pulse.regime.strength) == (
        RegimeDirection.RISING,
        RegimeStrength.STRONG,
    )
    assert pulse.benchmark_volatility is not None
    assert pulse.benchmark_volatility.symbol == "SPX"


def test_keeps_the_strongest_rise_and_the_strongest_fall() -> None:
    moves = [item("A", 0.02), item("B", 0.115), item("C", -0.03), item("D", -0.01), item("E", None)]

    pulse = service(moves).pulse()

    assert [mover.symbol for mover in pulse.movers] == ["B", "C"]


def test_the_agenda_starts_today_hour_first_then_the_days_without_hour() -> None:
    pulse = service([]).pulse()

    assert [event.title for event in pulse.agenda] == ["Ce matin", "Sans heure", "Demain"]


def test_without_any_move_there_is_no_breadth_share_but_the_trend_still_votes() -> None:
    pulse = service([]).pulse()

    assert pulse.breadth.advancing_share is None
    assert pulse.regime is not None
    assert pulse.regime.strength is RegimeStrength.MODERATE


def test_says_the_engine_mode_its_measures_come_from() -> None:
    # Relecture n° 2 : en Simulé, le régime porte sur des cours simulés, et le pouls le dit
    assert service([], MarketMode.SIMULATED).pulse().market_mode is MarketMode.SIMULATED
    assert service([]).pulse().market_mode is MarketMode.REAL_DELAYED


def test_names_only_the_indices_whose_trend_voted() -> None:
    pulse = service([]).pulse()

    # Le TUNINDEX simulé ne vote jamais
    assert pulse.trend_symbols == ["SPX", "SX5E", "CAC40"]


def test_an_index_without_enough_closes_does_not_vote() -> None:
    class ShortHistory(FakeOverview):
        def summary(self, period: OverviewPeriod, is_public: bool) -> MarketSummary:
            summary = super().summary(period, is_public)
            if period is OverviewPeriod.ONE_MONTH:
                # Deux clôtures pour l'Euro Stoxx 50 : pas de tendance sur 20 séances
                summary.indices[1] = item("SX5E", None, [100.0, 101.0])
            return summary

    pulse = MarketPulseService(
        ShortHistory([]),  # type: ignore[arg-type]
        FakeCalendar(),  # type: ignore[arg-type]
        lambda: NOW,
        lambda: MarketMode.REAL_DELAYED,
    ).pulse()

    assert pulse.trend_symbols == ["SPX", "CAC40"]


def test_the_volatility_says_when_its_closes_are_synthetic() -> None:
    class SyntheticHistory(FakeOverview):
        def summary(self, period: OverviewPeriod, is_public: bool) -> MarketSummary:
            summary = super().summary(period, is_public)
            if period is OverviewPeriod.ONE_MONTH:
                spx = item("SPX", None, rising(100, 103))
                summary.indices[0] = replace(spx, has_synthetic_history=True)
            return summary

    pulse = MarketPulseService(
        SyntheticHistory([]),  # type: ignore[arg-type]
        FakeCalendar(),  # type: ignore[arg-type]
        lambda: NOW,
        lambda: MarketMode.REAL_DELAYED,
    ).pulse()

    assert pulse.benchmark_volatility is not None
    assert pulse.benchmark_volatility.has_synthetic_history is True
