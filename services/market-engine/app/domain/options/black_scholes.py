"""Prix et sensibilités d'une option européenne sur action, modèle de Black-Scholes (FOR-04).

Fiches : docs/formules.md, F-OPT-01 (prix) et F-OPT-02 (sensibilités, les « grecques »).

Hypothèses du modèle, dites à l'écran : option européenne (exercée seulement à l'échéance), action
sans dividende pendant la durée de l'option, volatilité et taux constants, cours log-normal.
Temps en années : jours calendaires / 365 ; taux continu. Calculs en nombres à virgule flottante :
c'est un prix de modèle, arrondi à l'affichage (CLAUDE.md §9).
"""

import math
from dataclasses import dataclass
from enum import StrEnum

DAYS_PER_YEAR = 365
# Sensibilités « par point » : pour +1 point de volatilité (20 % → 21 %) ou de taux
PERCENTAGE_POINT = 0.01


class OptionKind(StrEnum):
    CALL = "CALL"
    PUT = "PUT"


@dataclass(frozen=True, slots=True)
class MarketInputs:
    """Ce que le modèle sait du marché : cours du sous-jacent, durée restante (années), taux sans
    risque continu, volatilité annualisée."""

    spot: float
    years: float
    rate: float
    volatility: float

    def __post_init__(self) -> None:
        if self.spot <= 0 or self.years <= 0 or self.volatility <= 0:
            raise ValueError("cours, durée et volatilité doivent être strictement positifs")


@dataclass(frozen=True, slots=True)
class Greeks:
    """Sensibilités d'une option (ou d'une position) au marché.

    - `delta` : variation du prix pour +1 sur le cours du sous-jacent ;
    - `gamma` : variation du delta pour +1 sur le cours ;
    - `vega` : variation du prix pour +1 point de volatilité ;
    - `theta` : variation du prix en un jour calendaire, toutes choses égales par ailleurs ;
    - `rho` : variation du prix pour +1 point de taux.
    """

    delta: float
    gamma: float
    vega: float
    theta: float
    rho: float

    def scaled(self, factor: float) -> Greeks:
        return Greeks(
            self.delta * factor,
            self.gamma * factor,
            self.vega * factor,
            self.theta * factor,
            self.rho * factor,
        )

    def plus(self, other: Greeks) -> Greeks:
        return Greeks(
            self.delta + other.delta,
            self.gamma + other.gamma,
            self.vega + other.vega,
            self.theta + other.theta,
            self.rho + other.rho,
        )


NO_GREEKS = Greeks(0.0, 0.0, 0.0, 0.0, 0.0)


def normal_cdf(value: float) -> float:
    """Fonction de répartition de la loi normale centrée réduite, N(x)."""
    return 0.5 * (1.0 + math.erf(value / math.sqrt(2.0)))


def normal_pdf(value: float) -> float:
    """Densité de la loi normale centrée réduite, n(x)."""
    return math.exp(-0.5 * value * value) / math.sqrt(2.0 * math.pi)


def d1_d2(strike: float, market: MarketInputs) -> tuple[float, float]:
    """d1 = (ln(S/K) + (r + v²/2)·T) / (v·√T) ; d2 = d1 - v·√T, avec v la volatilité."""
    volatility_over_time = market.volatility * math.sqrt(market.years)
    d1 = (
        math.log(market.spot / strike) + (market.rate + market.volatility**2 / 2) * market.years
    ) / volatility_over_time
    return d1, d1 - volatility_over_time


def option_price(kind: OptionKind, strike: float, market: MarketInputs) -> float:
    """Call : S·N(d1) - K·e^(-rT)·N(d2) ; put : K·e^(-rT)·N(-d2) - S·N(-d1)."""
    d1, d2 = d1_d2(strike, market)
    discounted_strike = strike * math.exp(-market.rate * market.years)
    if kind is OptionKind.CALL:
        return market.spot * normal_cdf(d1) - discounted_strike * normal_cdf(d2)
    return discounted_strike * normal_cdf(-d2) - market.spot * normal_cdf(-d1)


def option_greeks(kind: OptionKind, strike: float, market: MarketInputs) -> Greeks:
    """Dérivées du prix de Black-Scholes (Hull, ch. 19), ramenées à des unités lisibles : vega et
    rho par point, theta par jour calendaire."""
    d1, d2 = d1_d2(strike, market)
    root_time = math.sqrt(market.years)
    density = normal_pdf(d1)
    discounted_strike = strike * math.exp(-market.rate * market.years)
    time_decay = -market.spot * density * market.volatility / (2 * root_time)
    gamma = density / (market.spot * market.volatility * root_time)
    vega = market.spot * density * root_time * PERCENTAGE_POINT
    if kind is OptionKind.CALL:
        delta = normal_cdf(d1)
        theta_per_year = time_decay - market.rate * discounted_strike * normal_cdf(d2)
        rho = discounted_strike * market.years * normal_cdf(d2) * PERCENTAGE_POINT
    else:
        delta = normal_cdf(d1) - 1
        theta_per_year = time_decay + market.rate * discounted_strike * normal_cdf(-d2)
        rho = -discounted_strike * market.years * normal_cdf(-d2) * PERCENTAGE_POINT
    return Greeks(delta, gamma, vega, theta_per_year / DAYS_PER_YEAR, rho)


def payoff_at_expiry(kind: OptionKind, strike: float, spot: float) -> float:
    """Ce que rapporte l'option à l'échéance : max(S - K, 0) pour un call, max(K - S, 0) pour un
    put."""
    if kind is OptionKind.CALL:
        return max(spot - strike, 0.0)
    return max(strike - spot, 0.0)
