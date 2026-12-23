"""Résumé des marchés de la page d'accueil (refonte visuelle 2, ADR-022 D2).

Les mesures de période (départ, volatilité, activité, courbe miniature) sont relevées tous les
quarts d'heure (`period_statistics`) ; la variation est recalculée à chaque appel sur la dernière
clôture du moment : elle suit les prix en direct. Un visiteur non connecté ne voit que les
instruments simulés et les obligations calculées sur les courbes officielles (ADR-015 D2,
ADR-022 D1) ; les autres sont nommés, sans aucun chiffre.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime, time
from enum import StrEnum

from app.domain.candles import Timeframe, series_of_mode
from app.domain.engine_settings import MarketMode
from app.domain.instrument import AssetClass, Instrument
from app.domain.market_overview import (
    SESSIONS_IN_PERIOD,
    SPARKLINE_POINTS,
    OverviewPeriod,
    RankedInstrument,
    Ranking,
    change_since,
    downsample,
    is_publicly_displayable,
    rank,
)
from app.domain.official_curve import OfficialCurve
from app.domain.quote_route import QuoteProvider
from app.services.candle_repository import CandleRepository
from app.services.candle_service import MAX_DAILY_CANDLES, CandleService
from app.services.catalogue_repository import CatalogueRepository
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.errors import InstrumentNotFoundError
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.period_statistics_repository import (
    PeriodStatisticsRepository,
    StoredStatistics,
)
from app.services.simulation_repository import SimulationRepository

# Indices majeurs du résumé : les grandes places du catalogue, et la Bourse de Tunis
MAJOR_INDICES = ("SPX", "NDX", "DJI", "SX5E", "CAC40", "DAX", "FTSE100", "N225", "HSI", "TUNINDEX")
# Cartes sous le graphique : le dinar, l'euro, l'or et le pétrole, puis les taux à 10 ans
SUMMARY_INSTRUMENTS = ("USDTND", "EURUSD", "GC", "BZ")
# Bougies d'une séance pour la courbe d'un jour : 5 minutes, jusqu'à 24 heures de cotation
INTRADAY_CANDLES = 288
# Points du grand graphique : assez pour vingt ans de séances lisibles sur un écran large
SERIES_POINTS = 500
# Bougies horaires d'une semaine : jusqu'à 24 heures de cotation par jour, 5 séances
WEEK_HOURLY_CANDLES = 120
WEEK_SESSIONS = 5
PERCENT = 100.0


@dataclass(frozen=True, slots=True)
class RateDefinition:
    code: str
    name: str
    curve: str
    maturity_years: float
    # L'État émetteur (ISO 3166-1) : le taux prend son drapeau, celui de ses obligations (EXT-65)
    issuer_country: str


TEN_YEAR_RATES = (
    RateDefinition("US10Y", "Taux à 10 ans des États-Unis", "US_TREASURY", 10.0, "US"),
    RateDefinition("DE10Y", "Taux à 10 ans de l'Allemagne", "BUNDESBANK_YIELD_CURVE", 10.0, "DE"),
)


class ItemKind(StrEnum):
    INSTRUMENT = "INSTRUMENT"
    RATE = "RATE"


@dataclass(frozen=True, slots=True)
class OverviewPoint:
    at: datetime
    value: float


@dataclass(frozen=True, slots=True)
class OverviewItem:
    """Un instrument ou un taux du résumé ; sans chiffre quand il est réservé aux inscrits."""

    symbol: str
    name: str
    kind: ItemKind
    asset_class: AssetClass | None
    market_code: str | None
    # Devise de cotation ; « % » pour un taux
    unit: str
    is_restricted: bool
    provider: QuoteProvider | None
    last_value: float | None = None
    last_day: date | None = None
    start_value: float | None = None
    # Écart avec le départ de la période : dans l'unité, en points de pourcentage pour un taux
    change: float | None = None
    # Variation simple (F-MKT-19) ; aucune pour un taux, dont l'écart est déjà en points
    change_ratio: float | None = None
    volatility: float | None = None
    relative_volume: float | None = None
    is_shorter_than_period: bool = False
    has_synthetic_history: bool = False
    # Une image gardée par Floorlight (logo, drapeau, matière première ; EXT-65)
    has_logo: bool = False
    # L'instrument dont l'image représente l'élément : lui-même, ou pour un taux une obligation
    # du même État, qui porte son drapeau
    logo_symbol: str | None = None
    points: list[OverviewPoint] = field(default_factory=list)
    sources: list[DataSource] = field(default_factory=list)


@dataclass(frozen=True, slots=True)
class Movers:
    period: OverviewPeriod
    asset_class: AssetClass | None
    market_code: str | None
    # Instruments classés, et ceux de la sélection réservés aux inscrits (visiteur)
    measured: int
    restricted: int
    measured_at: datetime | None
    rankings: dict[Ranking, list[OverviewItem]]


@dataclass(frozen=True, slots=True)
class DayMoves:
    """Les instruments classés du jour, comme dans les classements : la largeur du marché."""

    items: list[OverviewItem]
    measured_at: datetime | None
    # Instruments actifs du catalogue
    followed: int


@dataclass(frozen=True, slots=True)
class MarketSummary:
    period: OverviewPeriod
    measured_at: datetime | None
    indices: list[OverviewItem]
    indicators: list[OverviewItem]


@dataclass(frozen=True, slots=True)
class ChartPoints:
    points: list[OverviewPoint]
    sources: list[DataSource]


@dataclass(frozen=True, slots=True)
class LiveClose:
    last_day: date
    last_close: float
    previous_close: float | None


class MarketOverviewService:
    def __init__(
        self,
        catalogue: CatalogueRepository,
        candles: CandleRepository,
        candle_service: CandleService,
        statistics: PeriodStatisticsRepository,
        curves: OfficialCurveRepository,
        simulation: SimulationRepository,
        data_sources: DataSourceRepository,
    ) -> None:
        self.catalogue = catalogue
        self.candles = candles
        self.candle_service = candle_service
        self.statistics = statistics
        self.curves = curves
        self.simulation = simulation
        self.data_sources = data_sources

    def movers(
        self,
        period: OverviewPeriod,
        asset_class: AssetClass | None,
        market_code: str | None,
        limit: int,
        is_public: bool,
    ) -> Movers:
        """Plus fortes hausses et baisses, plus actifs, plus volatils d'une sélection."""
        selection = [
            instrument
            for instrument in self.catalogue.list_instruments(asset_class)
            if market_code is None or instrument.market_code == market_code
        ]
        shown = [i for i in selection if not is_public or is_publicly_displayable(i)]
        stored = self.statistics.of_period(period)
        measured = self._comparable([i for i in shown if i.symbol in stored])
        live = self._live_closes([instrument.symbol for instrument in measured])
        items = {
            instrument.symbol: self._item(instrument, stored[instrument.symbol], live, period)
            for instrument in measured
        }
        ranked = [
            RankedInstrument(symbol, item.change_ratio, item.volatility, item.relative_volume)
            for symbol, item in items.items()
            if item.change_ratio is not None
        ]
        chosen = {ranking: rank(ranked, ranking, limit) for ranking in Ranking}
        if period is OverviewPeriod.ONE_DAY:
            symbols = sorted({entry.symbol for entries in chosen.values() for entry in entries})
            items.update(self._with_intraday_points([items[symbol] for symbol in symbols]))
        return Movers(
            period=period,
            asset_class=asset_class,
            market_code=market_code,
            measured=len(measured),
            restricted=len(selection) - len(shown),
            measured_at=_measured_at(stored.values()),
            rankings={
                ranking: [items[entry.symbol] for entry in entries]
                for ranking, entries in chosen.items()
            },
        )

    def day_moves(self) -> DayMoves:
        """La variation du jour de chaque instrument classable (Command Center, EXT-243) : les
        mêmes que les classements du jour, à la dernière clôture du moment."""
        followed = self.catalogue.list_instruments(None)
        stored = self.statistics.of_period(OverviewPeriod.ONE_DAY)
        measured = self._comparable([i for i in followed if i.symbol in stored])
        live = self._live_closes([instrument.symbol for instrument in measured])
        return DayMoves(
            items=[
                self._item(instrument, stored[instrument.symbol], live, OverviewPeriod.ONE_DAY)
                for instrument in measured
            ],
            measured_at=_measured_at(stored.values()),
            followed=len(followed),
        )

    def _comparable(self, measured: list[Instrument]) -> list[Instrument]:
        """En Réel différé, un classement ne mêle pas des cours simulés à des cours réels (règle
        d'or 19) : les instruments sans fournisseur n'y entrent que si aucun autre n'en a (onglet
        Bourse de Tunis)."""
        if self.simulation.engine_settings().mode is not MarketMode.REAL_DELAYED:
            return measured
        real = [instrument for instrument in measured if instrument.quote_route is not None]
        return real or measured

    def summary(self, period: OverviewPeriod, is_public: bool) -> MarketSummary:
        """Les indices majeurs, puis le dinar, l'euro, l'or, le pétrole et les taux à 10 ans."""
        stored = self.statistics.of_period(period)
        indices = self._listed(MAJOR_INDICES, stored, period, is_public)
        instruments = self._listed(SUMMARY_INSTRUMENTS, stored, period, is_public)
        rates = [self._rate(definition, period) for definition in TEN_YEAR_RATES]
        return MarketSummary(
            period=period,
            measured_at=_measured_at(stored.values()),
            indices=indices,
            indicators=[*instruments, *(rate for rate in rates if rate is not None)],
        )

    def series(self, symbol: str, period: OverviewPeriod, is_public: bool) -> OverviewItem:
        """Le grand graphique d'un instrument ou d'un taux à 10 ans : sa courbe de la période,
        sa dernière valeur et sa variation, les mêmes que dans la liste."""
        rate = next((item for item in TEN_YEAR_RATES if item.code == symbol), None)
        if rate is not None:
            found = self._rate(rate, period, SERIES_POINTS)
            if found is None:
                raise InstrumentNotFoundError(symbol)
            return found
        instrument = self.catalogue.find_instrument(symbol)
        if instrument is None or not instrument.is_active:
            raise InstrumentNotFoundError(symbol)
        if is_public and not is_publicly_displayable(instrument):
            # Pour un visiteur, un instrument d'un fournisseur tiers n'a pas de courbe publique
            raise InstrumentNotFoundError(symbol)
        stored = self.statistics.of_period(period).get(symbol)
        if stored is None:
            return _without_values(instrument, is_restricted=False)
        item = self._item(instrument, stored, self._live_closes([symbol]), period)
        chart = self._chart_points(symbol, period)
        return replace(item, points=chart.points, sources=chart.sources)

    def _listed(
        self,
        symbols: Sequence[str],
        stored: dict[str, StoredStatistics],
        period: OverviewPeriod,
        is_public: bool,
    ) -> list[OverviewItem]:
        instruments = [
            instrument
            for symbol in symbols
            if (instrument := self.catalogue.find_instrument(symbol)) is not None
            and instrument.is_active
        ]
        visible = [
            instrument
            for instrument in instruments
            if (not is_public or is_publicly_displayable(instrument))
            and instrument.symbol in stored
        ]
        live = self._live_closes([instrument.symbol for instrument in visible])
        measured = {
            instrument.symbol: self._item(instrument, stored[instrument.symbol], live, period)
            for instrument in visible
        }
        if period is OverviewPeriod.ONE_DAY:
            measured.update(self._with_intraday_points(list(measured.values())))
        return [
            measured.get(instrument.symbol)
            or _without_values(
                instrument, is_restricted=is_public and not is_publicly_displayable(instrument)
            )
            for instrument in instruments
        ]

    def _item(
        self,
        instrument: Instrument,
        stored: StoredStatistics,
        live: dict[str, LiveClose],
        period: OverviewPeriod,
    ) -> OverviewItem:
        statistics = stored.statistics
        latest = live.get(instrument.symbol)
        last_day, last_close = statistics.end_day, statistics.end_close
        start = statistics.start_close
        if latest is not None and latest.last_day >= statistics.end_day:
            last_day, last_close = latest.last_day, latest.last_close
            if period is OverviewPeriod.ONE_DAY and latest.previous_close is not None:
                # Une séance commencée après le relevé : la veille est la dernière séance relevée
                start = latest.previous_close
        points = [
            OverviewPoint(_at_close(day), close) for day, close in stored.points if day < last_day
        ]
        points.append(OverviewPoint(_at_close(last_day), last_close))
        return OverviewItem(
            symbol=instrument.symbol,
            name=instrument.name,
            kind=ItemKind.INSTRUMENT,
            asset_class=instrument.asset_class,
            market_code=instrument.market_code,
            unit=instrument.currency,
            is_restricted=False,
            provider=None if instrument.quote_route is None else instrument.quote_route.provider,
            has_logo=instrument.has_logo,
            last_value=last_close,
            last_day=last_day,
            start_value=start,
            change=last_close - start,
            change_ratio=change_since(start, last_close),
            volatility=statistics.volatility,
            relative_volume=statistics.relative_volume,
            is_shorter_than_period=statistics.is_shorter_than_period,
            has_synthetic_history=stored.has_synthetic_history,
            points=points,
        )

    def _live_closes(self, symbols: Sequence[str]) -> dict[str, LiveClose]:
        """Les deux dernières clôtures journalières de chaque symbole (direct compris)."""
        if not symbols:
            return {}
        daily = self.candle_service.daily_closes(symbols, 2)
        found: dict[str, LiveClose] = {}
        for symbol, closes in daily.closes.items():
            days = sorted(closes)
            if days:
                found[symbol] = LiveClose(
                    last_day=days[-1],
                    last_close=closes[days[-1]],
                    previous_close=closes[days[-2]] if len(days) > 1 else None,
                )
        return found

    def _with_intraday_points(self, items: list[OverviewItem]) -> dict[str, OverviewItem]:
        """La courbe d'un jour : les bougies de 5 minutes de la dernière séance de chacun."""
        if not items:
            return {}
        series = series_of_mode(self.simulation.engine_settings().mode)
        stored = self.candles.load_recent_closes(
            [item.symbol for item in items], Timeframe.M5, series, INTRADAY_CANDLES
        )
        by_symbol: dict[str, list[OverviewPoint]] = {}
        for close in stored:
            by_symbol.setdefault(close.symbol, []).append(
                OverviewPoint(close.open_time, close.close)
            )
        updated: dict[str, OverviewItem] = {}
        for item in items:
            session = _last_session(by_symbol.get(item.symbol, []))
            if len(session) >= 2:
                updated[item.symbol] = replace(item, points=downsample(session))
        return updated

    def _chart_points(self, symbol: str, period: OverviewPeriod) -> ChartPoints:
        timeframe, limit = _chart_window(period)
        chart = self.candle_service.chart(symbol, timeframe, limit)
        points = [
            OverviewPoint(item.candle.open_time, float(item.candle.close)) for item in chart.candles
        ]
        if period is OverviewPeriod.ONE_DAY:
            points = _last_session(points)
        elif period is OverviewPeriod.ONE_WEEK:
            days = sorted({point.at.date() for point in points})[-WEEK_SESSIONS:]
            points = [point for point in points if point.at.date() >= days[0]] if days else []
        return ChartPoints(downsample(points, SERIES_POINTS), chart.sources)

    def _rate(
        self, definition: RateDefinition, period: OverviewPeriod, size: int = SPARKLINE_POINTS
    ) -> OverviewItem | None:
        """Taux à 10 ans lu sur la courbe officielle de chaque séance (Nelson-Siegel, F-MKT-04)."""
        sessions = SESSIONS_IN_PERIOD[period]
        curves = self.curves.latest(
            definition.curve, MAX_DAILY_CANDLES if sessions is None else sessions + 1
        )
        if len(curves) < 2:
            return None
        ordered = list(reversed(curves))
        values = [_rate_of(curve, definition) for curve in ordered]
        sources = self.data_sources.find_all([definition.curve])
        return OverviewItem(
            logo_symbol=self._issuer_flag(definition.issuer_country),
            symbol=definition.code,
            name=definition.name,
            kind=ItemKind.RATE,
            asset_class=None,
            market_code=None,
            unit="%",
            is_restricted=False,
            provider=None,
            last_value=values[-1],
            last_day=ordered[-1].day,
            start_value=values[0],
            change=values[-1] - values[0],
            is_shorter_than_period=sessions is not None and len(curves) < sessions + 1,
            points=downsample(
                [
                    OverviewPoint(_at_close(curve.day), value)
                    for curve, value in zip(ordered, values, strict=True)
                ],
                size,
            ),
            sources=sources,
        )

    def _issuer_flag(self, country: str) -> str | None:
        """Une obligation de cet État qui a son image : le drapeau du pays (ADR-055)."""
        return next(
            (
                bond.symbol
                for bond in self.catalogue.list_instruments(AssetClass.BOND)
                if bond.attributes.get("issuerCountry") == country and bond.has_logo
            ),
            None,
        )


def _chart_window(period: OverviewPeriod) -> tuple[Timeframe, int]:
    if period is OverviewPeriod.ONE_DAY:
        return Timeframe.M5, INTRADAY_CANDLES
    if period is OverviewPeriod.ONE_WEEK:
        return Timeframe.H1, WEEK_HOURLY_CANDLES
    sessions = SESSIONS_IN_PERIOD[period]
    return Timeframe.D1, MAX_DAILY_CANDLES if sessions is None else sessions + 1


def _rate_of(curve: OfficialCurve, definition: RateDefinition) -> float:
    return curve.zero_rate(definition.maturity_years) * PERCENT


def _last_session(points: list[OverviewPoint]) -> list[OverviewPoint]:
    """Les points du dernier jour qui en a, dans l'ordre du temps."""
    if not points:
        return []
    last_day = points[-1].at.date()
    return [point for point in points if point.at.date() == last_day]


def _at_close(day: date) -> datetime:
    """Une séance journalière est datée de son jour ; le point est placé à minuit UTC."""
    return datetime.combine(day, time(0), tzinfo=UTC)


def _measured_at(rows: Iterable[StoredStatistics]) -> datetime | None:
    """Heure du dernier relevé des mesures de période (aucune avant le premier)."""
    return max((row.computed_at for row in rows), default=None)


def _without_values(instrument: Instrument, is_restricted: bool) -> OverviewItem:
    """Un instrument nommé sans chiffre : réservé aux inscrits, ou pas encore mesuré."""
    return OverviewItem(
        symbol=instrument.symbol,
        name=instrument.name,
        kind=ItemKind.INSTRUMENT,
        asset_class=instrument.asset_class,
        market_code=instrument.market_code,
        unit=instrument.currency,
        is_restricted=is_restricted,
        provider=None if instrument.quote_route is None else instrument.quote_route.provider,
        has_logo=instrument.has_logo,
    )
