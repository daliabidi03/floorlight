"""Import de l'historique réel téléchargé (ANA-03, ADR-007 D9) ; il remplace le synthétique.

- actions, matières premières, devises : bougies journalières de Yahoo Finance, telles quelles
  (seulement arrondies au pas de cotation) ;
- courbes des taux : Nelson-Siegel ajusté chaque jour sur les taux du Trésor américain, de la
  BCE et de la Bundesbank, avec une échelle τ commune à tout l'historique de la source (des
  facteurs comparables d'un jour à l'autre, F-MKT-04) ; enregistrées comme courbes officielles
  (`official_curves`), et comme courbes de simulation du dollar et de l'euro ;
- obligations : prix de chaque émission sur la courbe officielle du jour de sa source
  (`officialCurve` : Bund sur la Bundesbank, OAT et BTP sur la BCE ; F-MKT-04, F-MKT-06) ;
- corrélations : estimées sur les deux dernières années (F-MKT-13), elles remplacent celles par
  défaut au prochain démarrage du fil des prix.

La bougie du jour du téléchargement est écartée : la journée n'était pas finie.
"""

import json
import logging
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from sqlalchemy import Engine

from app.domain.bond_pricing import FixedRateBond, clean_price
from app.domain.candles import Candle
from app.domain.correlation_estimate import (
    CorrelationEstimate,
    daily_changes,
    estimate_correlation,
    log_returns,
)
from app.domain.history_cleaning import Correction, clean_currency_history
from app.domain.instrument import AssetClass, Instrument
from app.domain.market_simulator import CURVE_FACTORS, curve_driver
from app.domain.official_curve import OfficialCurve
from app.domain.price_models import (
    fit_common_decay_time,
    fit_nelson_siegel,
    nelson_siegel_yield,
)
from app.domain.synthetic_history import bond_candles
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.correlation_repository import CorrelationRepository
from app.services.data_source_repository import DataSourceRepository
from app.services.history_download import BUNDESBANK_FILE, ECB_FILE, MANIFEST, yahoo_file
from app.services.history_sources import (
    parse_bundesbank_yields,
    parse_ecb_spot_rates,
    parse_treasury_par_yields,
    parse_yahoo_chart,
)
from app.services.official_curve_repository import OfficialCurveRepository
from app.services.simulation_repository import SimulationRepository, YieldCurveRecord

_logger = logging.getLogger(__name__)

PRICE_SOURCE = "YAHOO_FINANCE"
BOND_SOURCE = "COMPUTED_FROM_CURVE"
# Les courbes officielles qui servent aussi à simuler une devise (code de la source → devise)
SIMULATED_CURRENCY_OF_CURVE = {"US_TREASURY": "USD", "ECB_YIELD_CURVE": "EUR"}
CURVE_DESCRIPTIONS = {
    "USD": (
        "Trésor des États-Unis, taux au pair (approximation des taux zéro), "
        "ajustement Nelson-Siegel"
    ),
    "EUR": "BCE, courbe AAA de la zone euro, taux zéro, ajustement Nelson-Siegel",
}
# Un ajustement à 3 facteurs demande au moins 4 maturités observées ce jour-là.
MIN_CURVE_POINTS = 4

Factors = tuple[float, float, float]


@dataclass(frozen=True, slots=True)
class ImportedSeries:
    first_day: date
    last_day: date
    days: int
    source: str


@dataclass(frozen=True, slots=True)
class FittedCurves:
    days: int
    decay_time: float


@dataclass(slots=True)
class ImportReport:
    retrieved_at: datetime
    series: dict[str, ImportedSeries] = field(default_factory=dict)
    curves: dict[str, FittedCurves] = field(default_factory=dict)
    missing: list[str] = field(default_factory=list)
    corrections: dict[str, list[Correction]] = field(default_factory=dict)
    correlation: CorrelationEstimate | None = None


def read_retrieved_at(folder: Path) -> datetime:
    """Date de récupération inscrite par le téléchargement (`manifest.json`)."""
    manifest = json.loads((folder / MANIFEST).read_text())
    return datetime.fromisoformat(str(manifest["retrievedAt"]))


def import_history(engine: Engine, folder: Path) -> ImportReport:
    retrieved_at = read_retrieved_at(folder)
    report = ImportReport(retrieved_at=retrieved_at)
    catalogue = CatalogueRepository(engine)
    candles = CandleRepository(engine)
    simulation = SimulationRepository(engine)
    instruments = catalogue.list_instruments()
    history_symbols = catalogue.history_symbols()
    price_scales = catalogue.provider_price_scales()
    schedules = {market.code: market.schedule for market in catalogue.list_markets()}
    closes: dict[str, dict[date, float]] = {}

    for instrument in instruments:
        if instrument.symbol not in history_symbols:
            continue
        path = folder / yahoo_file(instrument.symbol)
        if not path.exists():
            report.missing.append(instrument.symbol)
            continue
        schedule = schedules[instrument.market_code]
        history = parse_yahoo_chart(
            json.loads(path.read_text()),
            instrument.tick_size,
            schedule.timezone,
            schedule.trading_day_starts_at,
            price_scales.get(instrument.symbol, Decimal(1)),
        )
        if instrument.asset_class is AssetClass.FOREX:
            # Avant d'écarter la journée en cours : son ouverture, déjà connue, sert à
            # reconstruire la clôture de la veille (règle 2 de F-MKT-14).
            history, corrections = clean_currency_history(history)
            if corrections:
                report.corrections[instrument.symbol] = corrections
        history = _before(history, retrieved_at)
        _save(candles, report, instrument.symbol, history, PRICE_SOURCE)
        closes[instrument.symbol] = {c.open_time.date(): float(c.close) for c in history}

    observed = _observed_curves(folder, retrieved_at)
    decay_times = {
        curve: fit_common_decay_time(
            [([m for m, _ in points], [r for _, r in points]) for points in days.values()]
        )
        for curve, days in observed.items()
    }
    fitted = {
        curve: {day: _fit(points, decay_times[curve]) for day, points in days.items()}
        for curve, days in observed.items()
    }
    official = OfficialCurveRepository(engine)
    for curve, daily_factors in fitted.items():
        official.save(
            [
                OfficialCurve(curve, day, *day_factors, decay_times[curve], retrieved_at)
                for day, day_factors in daily_factors.items()
            ]
        )
        report.curves[curve] = FittedCurves(len(daily_factors), decay_times[curve])
    factors: dict[str, dict[date, Factors]] = {}
    for curve, currency in SIMULATED_CURRENCY_OF_CURVE.items():
        if curve not in fitted:
            continue
        factors[currency] = fitted[curve]
        simulation.save_yield_curves(
            [
                YieldCurveRecord(
                    currency,
                    day,
                    *day_factors,
                    decay_times[curve],
                    CURVE_DESCRIPTIONS[currency],
                )
                for day, day_factors in fitted[curve].items()
            ]
        )

    for instrument in instruments:
        if instrument.asset_class is not AssetClass.BOND:
            continue
        curve = str(instrument.attributes.get("officialCurve", ""))
        if curve not in fitted:
            report.missing.append(instrument.symbol)
            continue
        history = _bond_history(instrument, fitted[curve], decay_times[curve], retrieved_at.date())
        _save(candles, report, instrument.symbol, history, BOND_SOURCE)

    sources = DataSourceRepository(engine)
    for code in (PRICE_SOURCE, BOND_SOURCE, *fitted):
        sources.mark_retrieved(code, retrieved_at)

    report.correlation = _estimate_correlation(closes, factors)
    if report.correlation is not None:
        CorrelationRepository(engine).save_active(report.correlation)
    _logger.info(
        "historique réel importé",
        extra={"series": len(report.series), "missing": report.missing, "curves": report.curves},
    )
    return report


def _before(history: list[Candle], retrieved_at: datetime) -> list[Candle]:
    return [candle for candle in history if candle.open_time.date() < retrieved_at.date()]


def _save(
    candles: CandleRepository,
    report: ImportReport,
    symbol: str,
    history: list[Candle],
    source: str,
) -> None:
    if not history:
        report.missing.append(symbol)
        return
    candles.replace_history(symbol, history, source)
    report.series[symbol] = ImportedSeries(
        first_day=history[0].open_time.date(),
        last_day=history[-1].open_time.date(),
        days=len(history),
        source=source,
    )


def _observed_curves(
    folder: Path, retrieved_at: datetime
) -> dict[str, dict[date, list[tuple[float, float]]]]:
    """Taux observés de chaque jour, par source officielle : (maturité, taux), au moins 4
    maturités.

    Un taux publié est définitif : la courbe du jour du téléchargement est gardée, si elle est
    déjà publiée (au contraire d'une bougie, qui n'est complète qu'à la clôture).
    """
    observed: dict[str, dict[date, list[tuple[float, float]]]] = {}
    treasury_files = sorted((folder / "us-treasury").glob("par-yields-*.csv"))
    if treasury_files:
        observed["US_TREASURY"] = {}
        for path in treasury_files:
            observed["US_TREASURY"].update(parse_treasury_par_yields(path.read_text()))
    if (folder / ECB_FILE).exists():
        observed["ECB_YIELD_CURVE"] = parse_ecb_spot_rates((folder / ECB_FILE).read_text())
    if (folder / BUNDESBANK_FILE).exists():
        observed["BUNDESBANK_YIELD_CURVE"] = parse_bundesbank_yields(
            (folder / BUNDESBANK_FILE).read_text(encoding="utf-8-sig")
        )
    return {
        curve: {
            day: points
            for day, points in sorted(days.items())
            if len(points) >= MIN_CURVE_POINTS and day <= retrieved_at.date()
        }
        for curve, days in observed.items()
    }


def _fit(points: list[tuple[float, float]], decay_time: float) -> Factors:
    level, slope, curvature, _ = fit_nelson_siegel(
        [maturity for maturity, _ in points], [rate for _, rate in points], [decay_time]
    )
    return (level, slope, curvature)


def _bond_history(
    instrument: Instrument,
    daily_factors: Mapping[date, Factors],
    decay_time: float,
    last_day: date,
) -> list[Candle]:
    """Prix journaliers de l'émission sur les courbes réelles, jusqu'à la veille de `last_day`."""
    attributes = instrument.attributes
    bond = FixedRateBond.from_attributes(attributes)
    spread = float(str(attributes.get("creditSpreadBps", 0)))
    days = [day for day in sorted(daily_factors) if day < min(bond.maturity, last_day)]

    def price_on(day: date, factors: Factors) -> float:
        def zero_rate(maturity: float) -> float:
            return nelson_siegel_yield(maturity, *factors, decay_time)

        return clean_price(bond, day, zero_rate, spread)

    return bond_candles(days, [daily_factors[day] for day in days], price_on, instrument.tick_size)


def _estimate_correlation(
    closes: Mapping[str, Mapping[date, float]], factors: Mapping[str, Mapping[date, Factors]]
) -> CorrelationEstimate | None:
    """Corrélations des facteurs du mode Simulé ; None si l'historique ne suffit pas."""
    series: dict[str, dict[date, float]] = {
        symbol: log_returns(values) for symbol, values in closes.items()
    }
    for currency, daily_factors in factors.items():
        for position, factor in enumerate(CURVE_FACTORS):
            values = {day: day_factors[position] for day, day_factors in daily_factors.items()}
            series[curve_driver(currency, factor)] = daily_changes(values)
    if not series:
        return None
    try:
        return estimate_correlation(series)
    except ValueError as error:
        _logger.warning("corrélations non estimées", extra={"reason": str(error)})
        return None
