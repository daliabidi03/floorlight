"""Simulateur de marché du mode Simulé (CLAUDE.md §5, ADR-007 D5).

À chaque pas, un vecteur de chocs corrélés (Cholesky) fait avancer :
- les actions et les devises : diffusion à sauts de Merton (un GBM si les sauts sont absents) ;
- les matières premières : Ornstein-Uhlenbeck sur le logarithme du prix (retour vers un prix
  de long terme, modèle de Schwartz à un facteur) ;
- les courbes des taux : les trois facteurs de Nelson-Siegel (niveau, pente, courbure) suivent
  chacun un processus de Vasicek ; chaque obligation est ensuite pricée sur la courbe de sa devise.

Un instrument dont la place est fermée ne bouge pas. Le temps compte en années de séance de sa
place : une volatilité annuelle de 20 % s'étale sur les heures d'ouverture, pas sur la nuit.
"""

import math
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime

import numpy as np
from numpy.typing import NDArray

from app.domain.bond_pricing import FixedRateBond, clean_price
from app.domain.price_models import (
    cholesky_factor,
    correlated_shocks,
    merton_step,
    nelson_siegel_yield,
    ornstein_uhlenbeck_step,
)

CURVE_FACTORS = ("LEVEL", "SLOPE", "CURVATURE")


@dataclass(frozen=True, slots=True)
class DiffusionModel:
    """Actions et devises : rendement annuel, volatilité, sauts de Merton (fréquence, taille)."""

    drift: float
    volatility: float
    jump_intensity: float = 0.0
    jump_mean: float = 0.0
    jump_volatility: float = 0.0


@dataclass(frozen=True, slots=True)
class MeanRevertingModel:
    """Matières premières : vitesse de retour, prix de long terme, volatilité du log-prix."""

    mean_reversion: float
    long_term_price: float
    volatility: float


@dataclass(frozen=True, slots=True)
class BondModel:
    """Obligation : pricée sur la courbe de `curve_currency`, plus un écart de crédit."""

    bond: FixedRateBond
    curve_currency: str
    credit_spread_bps: float


InstrumentModel = DiffusionModel | MeanRevertingModel | BondModel


@dataclass(frozen=True, slots=True)
class SimulatedInstrument:
    symbol: str
    model: InstrumentModel
    trading_seconds_per_year: float


@dataclass(frozen=True, slots=True)
class CurveDynamics:
    """Courbe de Nelson-Siegel dont les facteurs suivent un processus de Vasicek."""

    currency: str
    decay_time: float
    mean_reversion: float
    long_term_factors: tuple[float, float, float]
    factor_volatilities: tuple[float, float, float]
    trading_seconds_per_year: float


@dataclass(slots=True)
class CurveState:
    level: float
    slope: float
    curvature: float

    def as_tuple(self) -> tuple[float, float, float]:
        return (self.level, self.slope, self.curvature)


def curve_driver(currency: str, factor: str) -> str:
    """Nom du facteur de risque d'une courbe, ex. « CURVE-USD-LEVEL »."""
    return f"CURVE-{currency}-{factor}"


class MarketSimulator:
    """Fait avancer tous les prix d'un pas de temps. Garde l'état courant (prix, courbes)."""

    def __init__(
        self,
        instruments: Sequence[SimulatedInstrument],
        curves: Sequence[CurveDynamics],
        curve_states: Mapping[str, CurveState],
        drivers: Sequence[str],
        correlation: NDArray[np.float64],
        prices: Mapping[str, float],
        random: np.random.Generator,
    ) -> None:
        self.instruments = list(instruments)
        self.curves = {curve.currency: curve for curve in curves}
        self.curve_states = dict(curve_states)
        self.drivers = list(drivers)
        self.driver_index = {driver: index for index, driver in enumerate(self.drivers)}
        self.cholesky = cholesky_factor(correlation)
        self.prices = dict(prices)
        self.random = random
        self._check_every_driver_is_known()

    def _check_every_driver_is_known(self) -> None:
        expected = [
            instrument.symbol
            for instrument in self.instruments
            if not isinstance(instrument.model, BondModel)
        ] + [curve_driver(currency, factor) for currency in self.curves for factor in CURVE_FACTORS]
        missing = sorted(set(expected) - set(self.driver_index))
        if missing:
            raise ValueError(f"facteurs sans corrélation définie : {', '.join(missing)}")

    def step(
        self, now: datetime, elapsed_seconds: float, is_open: Callable[[str], bool]
    ) -> dict[str, float]:
        """Avance de `elapsed_seconds` ; renvoie le nouveau prix de chaque instrument ouvert."""
        shocks = correlated_shocks(self.cholesky, self.random.standard_normal(len(self.drivers)))
        open_curves = self._move_curves(elapsed_seconds, shocks, is_open)
        moved: dict[str, float] = {}
        for instrument in self.instruments:
            if not is_open(instrument.symbol):
                continue
            model = instrument.model
            if isinstance(model, BondModel):
                if model.curve_currency in open_curves:
                    moved[instrument.symbol] = self._bond_price(model, now)
                continue
            dt = elapsed_seconds / instrument.trading_seconds_per_year
            shock = float(shocks[self.driver_index[instrument.symbol]])
            moved[instrument.symbol] = self._move(instrument.symbol, model, dt, shock)
        self.prices.update(moved)
        return moved

    def bond_price(self, symbol: str, now: datetime) -> float:
        """Prix d'une obligation sur la courbe actuelle (au démarrage, avant tout pas)."""
        model = next(i.model for i in self.instruments if i.symbol == symbol)
        if not isinstance(model, BondModel):
            raise ValueError(f"{symbol} n'est pas une obligation")
        return self._bond_price(model, now)

    def _move(self, symbol: str, model: InstrumentModel, dt: float, shock: float) -> float:
        price = self.prices[symbol]
        if isinstance(model, DiffusionModel):
            jump_count = int(self.random.poisson(model.jump_intensity * dt))
            jump_sizes = self.random.normal(model.jump_mean, model.jump_volatility, jump_count)
            return merton_step(
                price,
                model.drift,
                model.volatility,
                model.jump_intensity,
                model.jump_mean,
                model.jump_volatility,
                dt,
                shock,
                [float(size) for size in jump_sizes],
            )
        if isinstance(model, MeanRevertingModel):
            log_price = ornstein_uhlenbeck_step(
                math.log(price),
                model.mean_reversion,
                math.log(model.long_term_price),
                model.volatility,
                dt,
                shock,
            )
            return math.exp(log_price)
        raise ValueError(f"modèle inattendu pour {symbol}")

    def _move_curves(
        self, elapsed_seconds: float, shocks: NDArray[np.float64], is_open: Callable[[str], bool]
    ) -> set[str]:
        """Fait avancer les courbes dont au moins une obligation est en séance."""
        open_currencies = {
            instrument.model.curve_currency
            for instrument in self.instruments
            if isinstance(instrument.model, BondModel) and is_open(instrument.symbol)
        }
        for currency in open_currencies:
            curve = self.curves[currency]
            state = self.curve_states[currency]
            dt = elapsed_seconds / curve.trading_seconds_per_year
            moved = [
                ornstein_uhlenbeck_step(
                    value,
                    curve.mean_reversion,
                    long_term,
                    volatility,
                    dt,
                    float(shocks[self.driver_index[curve_driver(currency, factor)]]),
                )
                for value, long_term, volatility, factor in zip(
                    state.as_tuple(),
                    curve.long_term_factors,
                    curve.factor_volatilities,
                    CURVE_FACTORS,
                    strict=True,
                )
            ]
            self.curve_states[currency] = CurveState(*moved)
        return open_currencies

    def _bond_price(self, model: BondModel, now: datetime) -> float:
        curve = self.curves[model.curve_currency]
        state = self.curve_states[model.curve_currency]

        def zero_rate(maturity: float) -> float:
            return nelson_siegel_yield(
                maturity, state.level, state.slope, state.curvature, curve.decay_time
            )

        return clean_price(model.bond, now.date(), zero_rate, model.credit_spread_bps)
