"""Historique journalier : synthétique tant qu'aucun historique réel n'est importé (ANA-03)."""

import logging
import zlib
from datetime import date

import numpy as np
from sqlalchemy import Engine

from app.domain.bond_pricing import FixedRateBond, clean_price
from app.domain.candles import Candle
from app.domain.instrument import AssetClass, Instrument
from app.domain.price_models import nelson_siegel_yield
from app.domain.synthetic_history import (
    bond_candles,
    business_days_before,
    candles_from_closes,
    daily_closes_backward,
    factor_paths_backward,
)
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.simulation_repository import (
    CurveParametersRecord,
    ModelParameters,
    SimulationRepository,
    YieldCurveRecord,
)

_logger = logging.getLogger(__name__)

# 5 ans de séances (ANA-03 : au moins 5 ans d'historique journalier).
HISTORY_TRADING_DAYS = 5 * 252
SYNTHETIC_SOURCE = "SYNTHETIC"
# Graine de l'historique synthétique : le même historique à chaque installation.
SYNTHETIC_SEED = 2026


def ensure_history(engine: Engine, today: date) -> int:
    """Crée l'historique synthétique des instruments qui n'en ont aucun ; renvoie leur nombre."""
    candles = CandleRepository(engine)
    simulation = SimulationRepository(engine)
    covered = candles.history_ranges()
    missing = [
        instrument
        for instrument in CatalogueRepository(engine).list_instruments()
        if instrument.symbol not in covered
    ]
    if not missing:
        return 0
    parameters = simulation.model_parameters()
    reference_prices = simulation.reference_prices()
    curves = simulation.latest_yield_curves()
    curve_parameters = simulation.curve_parameters()
    days = business_days_before(today, HISTORY_TRADING_DAYS)
    for instrument in missing:
        random = np.random.default_rng([SYNTHETIC_SEED, zlib.crc32(instrument.symbol.encode())])
        if instrument.asset_class is AssetClass.BOND:
            history = _bond_history(instrument, days, curves, curve_parameters, random)
        else:
            history = _price_history(
                instrument,
                days,
                float(reference_prices[instrument.symbol]),
                parameters[instrument.symbol],
                random,
            )
        candles.replace_history(instrument.symbol, history, SYNTHETIC_SOURCE)
    _logger.info(
        "historique synthétique créé",
        extra={"instruments": len(missing), "days": len(days), "lastDay": days[-1].isoformat()},
    )
    return len(missing)


def _price_history(
    instrument: Instrument,
    days: list[date],
    reference_price: float,
    parameters: ModelParameters,
    random: np.random.Generator,
) -> list[Candle]:
    volatility = float(parameters.values["volatility"])
    drift = float(parameters.values.get("drift", 0.0))
    closes = daily_closes_backward(reference_price, drift, volatility, len(days), random)
    return candles_from_closes(
        days,
        closes,
        volatility,
        float(parameters.values.get("averageDailyVolume", 0)),
        instrument.tick_size,
        random,
    )


def _bond_history(
    instrument: Instrument,
    days: list[date],
    curves: dict[str, YieldCurveRecord],
    curve_parameters: dict[str, CurveParametersRecord],
    random: np.random.Generator,
) -> list[Candle]:
    attributes = instrument.attributes
    bond = FixedRateBond(
        coupon_rate=float(str(attributes["couponRate"])),
        maturity=date.fromisoformat(str(attributes["maturityDate"])),
        coupon_frequency=int(str(attributes["couponFrequency"])),
    )
    spread = float(str(attributes.get("creditSpreadBps", 0)))
    currency = str(attributes["curveCurrency"])
    curve = curves[currency]
    dynamics = curve_parameters[currency]
    today_factors = (curve.level, curve.slope, curve.curvature)
    factors = factor_paths_backward(
        today_factors,
        today_factors,
        dynamics.mean_reversion,
        (dynamics.level_volatility, dynamics.slope_volatility, dynamics.curvature_volatility),
        len(days),
        random,
    )

    def price_on(day: date, day_factors: tuple[float, float, float]) -> float:
        def zero_rate(maturity: float) -> float:
            return nelson_siegel_yield(maturity, *day_factors, curve.decay_time)

        return clean_price(bond, day, zero_rate, spread)

    return bond_candles(days, factors, price_on, instrument.tick_size)
