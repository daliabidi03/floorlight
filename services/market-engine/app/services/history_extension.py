"""Prolongement quotidien de l'historique réel (EXT-242, partie A, n° 1).

L'historique réel s'importe à la main (`task data:download`, puis `task data:import`), et rien ne
le prolongeait : le backtest, les stratégies et les données des modèles d'IA s'arrêtaient au jour
de l'import, alors que les graphiques continuaient grâce aux bougies du fil des prix. Chaque jour,
les séances terminées depuis la dernière journée connue sont ajoutées :
- actions, matières premières, devises : le graphique journalier de Yahoo Finance, lu depuis la
  dernière journée connue, comme à l'import (mêmes règles de lecture, même source citée) ;
- obligations : leur prix calculé sur les courbes officielles, relevées chaque jour.

Aucune donnée inventée : un instrument dont la source ne répond pas garde son historique tel quel,
et le passage suivant réessaie. La journée en cours n'est jamais ajoutée (elle n'est pas finie).
"""

import logging
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any, Protocol

import httpx2
from sqlalchemy import Engine

from app.domain.candles import Candle
from app.domain.history_cleaning import clean_currency_history
from app.domain.history_freshness import last_completed_weekday
from app.domain.instrument import AssetClass, Instrument
from app.services.candle_repository import CandleRepository, HistoryRange
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSourceRepository
from app.services.history_import import BOND_SOURCE, PRICE_SOURCE, Factors, bond_history
from app.services.history_sources import parse_yahoo_chart
from app.services.official_curve_repository import OfficialCurveRepository

_logger = logging.getLogger(__name__)

# Les courbes relues pour une obligation : bien plus que les séances manquantes d'un mois
CURVE_DAYS_READ = 60
CHART_LOOKBACK = timedelta(days=5)


class ChartSource(Protocol):
    """Le graphique journalier Yahoo d'un instrument (`HistoryDownloader.chart`)."""

    def chart(self, ticker: str, since: date, until: datetime) -> dict[str, Any]: ...


@dataclass(slots=True)
class ExtensionReport:
    """Ce qu'un passage a ajouté : séances par instrument, instruments en échec, à jour."""

    added: dict[str, int] = field(default_factory=dict)
    failed: list[str] = field(default_factory=list)
    up_to_date: int = 0


def new_sessions(history: list[Candle], last_day: date, today: date) -> list[Candle]:
    """Les séances après `last_day` et avant `today`, en jours UTC comme les bornes en base."""
    return [
        candle for candle in history if last_day < candle.open_time.astimezone(UTC).date() < today
    ]


class HistoryExtension:
    def __init__(
        self,
        engine: Engine,
        charts: ChartSource,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
        after_each: Callable[[], None] = lambda: None,
    ) -> None:
        self.engine = engine
        self.charts = charts
        self.now = now
        # Appelé après chaque instrument : le service signale qu'il vit pendant un long passage
        self.after_each = after_each
        self.catalogue = CatalogueRepository(engine)
        self.candles = CandleRepository(engine)

    def run(self) -> ExtensionReport:
        now = self.now()
        today = now.astimezone(UTC).date()
        report = ExtensionReport()
        ranges = self.candles.history_ranges()
        instruments = self.catalogue.list_instruments()
        self._extend_prices(instruments, ranges, now, today, report)
        self._extend_bonds(instruments, ranges, today, report)
        sources = DataSourceRepository(self.engine)
        added_sources = {ranges[symbol].source for symbol in report.added if symbol in ranges}
        for source in added_sources:
            sources.mark_retrieved(source, now)
        _logger.info(
            "historique prolongé",
            extra={
                "instruments": len(report.added),
                "sessions": sum(report.added.values()),
                "failed": report.failed,
                "upToDate": report.up_to_date,
            },
        )
        return report

    def _extend_prices(
        self,
        instruments: list[Instrument],
        ranges: Mapping[str, HistoryRange],
        now: datetime,
        today: date,
        report: ExtensionReport,
    ) -> None:
        tickers = self.catalogue.history_symbols()
        price_scales = self.catalogue.provider_price_scales()
        schedules = {market.code: market.schedule for market in self.catalogue.list_markets()}
        for instrument in instruments:
            self.after_each()
            known = ranges.get(instrument.symbol)
            ticker = tickers.get(instrument.symbol)
            if ticker is None or known is None or known.source != PRICE_SOURCE:
                continue
            if known.last_day >= last_completed_weekday(today):
                report.up_to_date += 1
                continue
            schedule = schedules[instrument.market_code]
            try:
                # Quelques jours avant la dernière journée connue : une devise horodate sa séance la
                # veille au soir, et la règle de la journée isolée juge avec la séance précédente ;
                # seules les séances après la dernière journée connue sont ajoutées (new_sessions)
                document = self.charts.chart(ticker, known.last_day - CHART_LOOKBACK, now)
                history = parse_yahoo_chart(
                    document,
                    instrument.tick_size,
                    schedule.timezone,
                    schedule.trading_day_starts_at,
                    price_scales.get(instrument.symbol, Decimal(1)),
                )
            except (httpx2.HTTPError, KeyError, IndexError, TypeError, ValueError) as error:
                _logger.warning(
                    "historique non prolongé : nouvel essai au prochain passage",
                    extra={"symbol": instrument.symbol, "error": str(error)},
                )
                report.failed.append(instrument.symbol)
                continue
            if instrument.asset_class is AssetClass.FOREX:
                # Comme à l'import : l'ouverture du lendemain reconstruit une clôture douteuse
                history, _ = clean_currency_history(history)
            self._append(
                instrument.symbol,
                new_sessions(history, known.last_day, today),
                known.source,
                report,
            )

    def _extend_bonds(
        self,
        instruments: list[Instrument],
        ranges: Mapping[str, HistoryRange],
        today: date,
        report: ExtensionReport,
    ) -> None:
        official = OfficialCurveRepository(self.engine)
        curves_read: dict[str, tuple[dict[date, Factors], float]] = {}
        for instrument in instruments:
            known = ranges.get(instrument.symbol)
            if instrument.asset_class is not AssetClass.BOND or known is None:
                continue
            if known.source != BOND_SOURCE:
                continue
            if known.last_day >= last_completed_weekday(today):
                report.up_to_date += 1
                continue
            curve = str(instrument.attributes.get("officialCurve", ""))
            if curve not in curves_read:
                latest = official.latest(curve, CURVE_DAYS_READ)
                if not latest:
                    continue
                curves_read[curve] = (
                    {row.day: (row.level, row.slope, row.curvature) for row in latest},
                    latest[0].decay_time,
                )
            factors, decay_time = curves_read[curve]
            missing = {day: value for day, value in factors.items() if day > known.last_day}
            if not missing:
                continue
            history = bond_history(instrument, missing, decay_time, today)
            self._append(
                instrument.symbol,
                new_sessions(history, known.last_day, today),
                known.source,
                report,
            )

    def _append(
        self, symbol: str, sessions: list[Candle], source: str, report: ExtensionReport
    ) -> None:
        added = self.candles.append_history(symbol, sessions, source)
        if added > 0:
            report.added[symbol] = added
