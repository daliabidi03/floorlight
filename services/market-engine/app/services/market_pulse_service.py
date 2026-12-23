"""Pouls des marchés du Command Center (EXT-243, partie B.2, ADR-110 B2).

Tout vient des mesures déjà relevées pour le résumé des marchés (`period_statistics`, tous les
quarts d'heure, et la dernière clôture du moment) et du calendrier économique officiel : aucune
lecture nouvelle des bougies. La même réponse pour tous les connectés, sans donnée personnelle.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import date, datetime

from app.domain.engine_settings import MarketMode
from app.domain.market_overview import OverviewPeriod
from app.domain.market_pulse import (
    PULSE_SESSIONS,
    MarketBreadth,
    MarketRegime,
    market_breadth,
    market_regime,
    realized_volatility,
    trend_return,
)
from app.services.data_source_repository import DataSource
from app.services.economic_calendar_service import EconomicCalendarService
from app.services.economic_calendar_sources import EconomicEvent
from app.services.market_overview_service import MarketOverviewService, OverviewItem

# Les quatre indices du pouls : New York, la zone euro, Paris et Tunis (simulé)
PULSE_INDICES = ("SPX", "SX5E", "CAC40", "TUNINDEX")
# Les grands indices dont la tendance vote : ceux des places réelles, jamais le TUNINDEX simulé
TREND_INDICES = ("SPX", "SX5E", "CAC40")
# L'indice de la volatilité réalisée montrée : le S&P 500
VOLATILITY_BENCHMARK = "SPX"
# Le calendrier lu pour les prochaines publications, et combien en garder
AGENDA_DAYS = 30
AGENDA_EVENTS = 3


@dataclass(frozen=True, slots=True)
class PulseIndex:
    """Un indice du pouls : la variation du jour, et ses clôtures des 20 dernières séances."""

    day: OverviewItem
    closes: list[tuple[date, float]]


@dataclass(frozen=True, slots=True)
class BenchmarkVolatility:
    symbol: str
    name: str
    value: float
    last_day: date
    # Clôtures complétées par un historique synthétique : la volatilité le dit
    has_synthetic_history: bool


@dataclass(frozen=True, slots=True)
class MarketPulse:
    measured_at: datetime | None
    # Le mode du moteur : en Simulé ou en Rejeu, le pouls est calculé sur des cours simulés
    market_mode: MarketMode
    regime: MarketRegime | None
    # Les indices dont la tendance a vraiment voté (assez de clôtures)
    trend_symbols: list[str]
    breadth: MarketBreadth
    benchmark_volatility: BenchmarkVolatility | None
    instruments_followed: int
    indices: list[PulseIndex]
    # La plus forte hausse et la plus forte baisse du jour, avec leur activité relative
    movers: list[OverviewItem]
    agenda: list[EconomicEvent]
    # Les calendriers officiels de ces publications : lien, licence, date de relevé
    agenda_sources: list[DataSource]


def _closes(item: OverviewItem) -> list[tuple[date, float]]:
    return [(point.at.date(), point.value) for point in item.points]


class MarketPulseService:
    def __init__(
        self,
        overview: MarketOverviewService,
        calendar: EconomicCalendarService,
        now: Callable[[], datetime],
        market_mode: Callable[[], MarketMode],
    ) -> None:
        self.overview = overview
        self.calendar = calendar
        self.now = now
        self.market_mode = market_mode

    def pulse(self) -> MarketPulse:
        day = {
            item.symbol: item
            for item in self.overview.summary(OverviewPeriod.ONE_DAY, False).indices
        }
        month = {
            item.symbol: item
            for item in self.overview.summary(OverviewPeriod.ONE_MONTH, False).indices
        }
        moves = self.overview.day_moves()
        breadth = market_breadth(
            item.change_ratio for item in moves.items if item.change_ratio is not None
        )
        voted = {
            symbol: trend
            for symbol in TREND_INDICES
            if symbol in month
            and (trend := trend_return([close for _, close in _closes(month[symbol])])) is not None
        }
        trends = list(voted.values())
        volatility = self._benchmark_volatility(month)
        agenda, sources = self._next_publications()
        cited = {event.source for event in agenda}
        return MarketPulse(
            measured_at=moves.measured_at,
            market_mode=self.market_mode(),
            trend_symbols=list(voted),
            regime=market_regime(breadth, trends, None if volatility is None else volatility.value),
            breadth=breadth,
            benchmark_volatility=volatility,
            instruments_followed=moves.followed,
            indices=[
                PulseIndex(
                    day[symbol],
                    _closes(month[symbol])[-(PULSE_SESSIONS + 1) :] if symbol in month else [],
                )
                for symbol in PULSE_INDICES
                if symbol in day
            ],
            movers=_strongest_moves(moves.items),
            agenda=agenda,
            agenda_sources=[source for source in sources if source.code in cited],
        )

    def _benchmark_volatility(self, month: dict[str, OverviewItem]) -> BenchmarkVolatility | None:
        item = month.get(VOLATILITY_BENCHMARK)
        if item is None or item.last_day is None:
            return None
        value = realized_volatility([close for _, close in _closes(item)])
        return (
            None
            if value is None
            else BenchmarkVolatility(
                item.symbol, item.name, value, item.last_day, item.has_synthetic_history
            )
        )

    def _next_publications(self) -> tuple[list[EconomicEvent], list[DataSource]]:
        today = self.now().date()
        calendar = self.calendar.upcoming(AGENDA_DAYS)
        upcoming = [event for event in calendar.events if event.day >= today]
        # Le jour, puis l'heure quand la source la donne ; une publication sans heure après
        chosen = sorted(
            upcoming,
            key=lambda event: (
                event.day,
                event.starts_at is None,
                0.0 if event.starts_at is None else event.starts_at.timestamp(),
            ),
        )[:AGENDA_EVENTS]
        return chosen, calendar.sources


def _strongest_moves(items: Sequence[OverviewItem]) -> list[OverviewItem]:
    """La plus forte hausse et la plus forte baisse du jour (une seule si rien ne baisse)."""
    measured = [item for item in items if item.change_ratio is not None]
    rising = [item for item in measured if (item.change_ratio or 0) > 0]
    falling = [item for item in measured if (item.change_ratio or 0) < 0]
    chosen = [
        *([max(rising, key=lambda item: item.change_ratio or 0)] if rising else []),
        *([min(falling, key=lambda item: item.change_ratio or 0)] if falling else []),
    ]
    return chosen
