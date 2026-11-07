"""Le laboratoire de courbe des taux (EXT-06, F-EXT-11) : pricer une obligation sur deux modèles.

Nelson-Siegel décrit la forme d'une courbe ; Vasicek la déduit de la dynamique du taux court. Les
prix du laboratoire sont des hypothèses de l'utilisateur, jamais des cours.
"""

import math
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date

from app.domain.bond_pricing import FixedRateBond, clean_price, yield_to_maturity
from app.domain.price_models import nelson_siegel_yield

# Les maturités montrées à l'écran, en années
MATURITIES = (0.25, 0.5, 1.0, 2.0, 3.0, 5.0, 7.0, 10.0, 15.0, 20.0, 30.0)
VERY_SHORT = 1e-9


@dataclass(frozen=True, slots=True)
class NelsonSiegelCurve:
    level: float
    slope: float
    curvature: float
    decay_time: float

    def __post_init__(self) -> None:
        if self.decay_time <= 0:
            raise ValueError("Le paramètre de forme τ est positif")

    def zero_rate(self, maturity: float) -> float:
        return nelson_siegel_yield(
            maturity, self.level, self.slope, self.curvature, self.decay_time
        )


@dataclass(frozen=True, slots=True)
class VasicekCurve:
    """`speed` : vitesse de retour a ; `long_run` : taux long b ; `volatility` : sigma ;
    `short_rate` : taux court d'aujourd'hui r."""

    speed: float
    long_run: float
    volatility: float
    short_rate: float

    def __post_init__(self) -> None:
        if self.speed <= 0:
            raise ValueError("La vitesse de retour a est positive")
        if self.volatility < 0:
            raise ValueError("La volatilité sigma est positive ou nulle")

    def zero_rate(self, maturity: float) -> float:
        """R(t) = R∞ + (r - R∞)·B(t)/t + sigma²/(4a)·B(t)²/t, où B(t) = (1 - e^(-at))/a et
        R∞ = b - sigma²/(2a²)."""
        if maturity <= VERY_SHORT:
            return self.short_rate
        a = self.speed
        sigma_squared = self.volatility**2
        infinite = self.long_run - sigma_squared / (2 * a**2)
        loading = (1 - math.exp(-a * maturity)) / a
        return (
            infinite
            + (self.short_rate - infinite) * loading / maturity
            + sigma_squared / (4 * a) * loading**2 / maturity
        )


@dataclass(frozen=True, slots=True)
class LabPricing:
    rates: tuple[float, ...]
    clean_price: float
    yield_to_maturity: float


def price_on_curve(
    bond: FixedRateBond,
    settlement: date,
    zero_rate: Callable[[float], float],
    credit_spread_bps: float,
) -> LabPricing:
    price = clean_price(bond, settlement, zero_rate, credit_spread_bps)
    return LabPricing(
        rates=tuple(zero_rate(maturity) for maturity in MATURITIES),
        clean_price=price,
        yield_to_maturity=yield_to_maturity(bond, settlement, price),
    )
