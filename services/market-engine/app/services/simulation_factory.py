"""Construit le simulateur de marché à partir du catalogue et des paramètres en base."""

import logging
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

import numpy as np
from numpy.typing import NDArray

from app.domain.bond_pricing import FixedRateBond
from app.domain.correlation_completion import complete_correlation
from app.domain.correlation_defaults import default_correlation
from app.domain.correlation_estimate import CorrelationEstimate, correlation_for
from app.domain.instrument import AssetClass, Instrument, Market
from app.domain.market_simulator import (
    CURVE_FACTORS,
    BondModel,
    CurveDynamics,
    CurveState,
    DiffusionModel,
    InstrumentModel,
    MarketSimulator,
    MeanRevertingModel,
    SimulatedInstrument,
    curve_driver,
)
from app.services.simulation_repository import (
    CurveParametersRecord,
    ModelParameters,
    YieldCurveRecord,
)

_logger = logging.getLogger(__name__)


@dataclass(frozen=True, slots=True)
class SimulationInputs:
    instruments: Sequence[Instrument]
    markets: Mapping[str, Market]
    parameters: Mapping[str, ModelParameters]
    curves: Mapping[str, YieldCurveRecord]
    curve_parameters: Mapping[str, CurveParametersRecord]
    starting_prices: Mapping[str, float]
    # Estimée sur l'historique réel (F-MKT-13) ; sinon, les corrélations par défaut.
    estimated_correlation: CorrelationEstimate | None = None


def build_simulator(inputs: SimulationInputs, random: np.random.Generator) -> MarketSimulator:
    simulated = [_simulated_instrument(instrument, inputs) for instrument in inputs.instruments]
    curves = _curve_dynamics(simulated, inputs)
    drivers = [i.symbol for i in simulated if not isinstance(i.model, BondModel)] + [
        curve_driver(curve.currency, factor) for curve in curves for factor in CURVE_FACTORS
    ]
    return MarketSimulator(
        instruments=simulated,
        curves=curves,
        curve_states={
            curve.currency: CurveState(*_curve_record(inputs, curve.currency)) for curve in curves
        },
        drivers=drivers,
        correlation=simulation_correlation(drivers, inputs),
        prices=inputs.starting_prices,
        random=random,
    )


def simulation_correlation(drivers: list[str], inputs: SimulationInputs) -> NDArray[np.float64]:
    """L'estimation sur l'historique ; complétée par les corrélations par défaut pour les facteurs
    qu'elle ne couvre pas (F-MKT-17) ; sans estimation, celles par défaut."""
    defaults = default_correlation(
        drivers,
        {instrument.symbol: instrument.asset_class for instrument in inputs.instruments},
        {instrument.symbol: instrument.market_code for instrument in inputs.instruments},
    )
    estimate = inputs.estimated_correlation
    if estimate is None:
        _logger.info("corrélations par défaut (aucune estimation sur l'historique)")
        return defaults
    estimated = correlation_for(drivers, estimate)
    missing = [driver for driver in drivers if driver not in estimate.drivers]
    _logger.info(
        "corrélations estimées sur l'historique",
        extra={
            "estimatedFrom": estimate.first_day.isoformat(),
            "estimatedTo": estimate.last_day.isoformat(),
            "observations": estimate.observations,
            "completedWithDefaults": missing,
        },
    )
    if estimated is not None:
        return estimated
    return complete_correlation(drivers, estimate, defaults)


def _simulated_instrument(instrument: Instrument, inputs: SimulationInputs) -> SimulatedInstrument:
    schedule = inputs.markets[instrument.market_code].schedule
    return SimulatedInstrument(
        symbol=instrument.symbol,
        model=_model(instrument, inputs.parameters[instrument.symbol]),
        trading_seconds_per_year=schedule.trading_seconds_per_year(),
    )


def _model(instrument: Instrument, parameters: ModelParameters) -> InstrumentModel:
    values = parameters.values
    if parameters.model in ("GBM", "MERTON"):
        return DiffusionModel(
            drift=float(values["drift"]),
            volatility=float(values["volatility"]),
            jump_intensity=float(values.get("jumpIntensity", 0.0)),
            jump_mean=float(values.get("jumpMean", 0.0)),
            jump_volatility=float(values.get("jumpVolatility", 0.0)),
        )
    if parameters.model == "MEAN_REVERTING":
        return MeanRevertingModel(
            mean_reversion=float(values["meanReversion"]),
            long_term_price=float(values["longTermPrice"]),
            volatility=float(values["volatility"]),
        )
    if parameters.model == "YIELD_CURVE" and instrument.asset_class is AssetClass.BOND:
        attributes = instrument.attributes
        bond = FixedRateBond.from_attributes(attributes)
        return BondModel(
            bond=bond,
            curve_currency=str(attributes["curveCurrency"]),
            credit_spread_bps=float(str(attributes.get("creditSpreadBps", 0))),
        )
    raise ValueError(f"modèle {parameters.model} inconnu pour {instrument.symbol}")


def _curve_dynamics(
    simulated: Sequence[SimulatedInstrument], inputs: SimulationInputs
) -> list[CurveDynamics]:
    """Une courbe par devise d'obligation ; elle avance au rythme de la place de ses obligations."""
    seconds_per_year: dict[str, float] = {}
    for instrument in simulated:
        if isinstance(instrument.model, BondModel):
            seconds_per_year[instrument.model.curve_currency] = instrument.trading_seconds_per_year
    dynamics = []
    for currency, trading_seconds in seconds_per_year.items():
        curve = inputs.curves[currency]
        parameters = inputs.curve_parameters[currency]
        dynamics.append(
            CurveDynamics(
                currency=currency,
                decay_time=curve.decay_time,
                mean_reversion=parameters.mean_reversion,
                long_term_factors=(curve.level, curve.slope, curve.curvature),
                factor_volatilities=(
                    parameters.level_volatility,
                    parameters.slope_volatility,
                    parameters.curvature_volatility,
                ),
                trading_seconds_per_year=trading_seconds,
            )
        )
    return dynamics


def _curve_record(inputs: SimulationInputs, currency: str) -> tuple[float, float, float]:
    curve = inputs.curves[currency]
    return (curve.level, curve.slope, curve.curvature)
