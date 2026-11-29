"""Pouls des marchés du Command Center (EXT-243, partie B.2, ADR-110 B2) : formules pures.

- largeur du marché (F-MKT-23) : hausses, baisses et instruments inchangés du jour ;
- volatilité réalisée sur 20 séances (F-MKT-24) ;
- tendance sur 20 séances (F-MKT-25) ;
- régime du marché (F-MKT-26), tiré des trois.

Ce sont des mesures, jamais une recommandation d'investissement.
"""

from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from enum import StrEnum
from statistics import fmean

from app.domain.risk_metrics import annualized_volatility, simple_returns

# Fenêtre des mesures : 20 séances, environ un mois de bourse
PULSE_SESSIONS = 20
# Part des hausses (sur hausses et baisses) qui fait pencher la largeur
BROAD_RISE_SHARE = 0.60
BROAD_FALL_SHARE = 0.40
# Une tendance de 2 % sur 20 séances (environ 25 % l'an) compte ; en deçà, elle est neutre
TREND_THRESHOLD = 0.02
# Seuils pédagogiques de la volatilité annualisée d'un grand indice (fiche F-MKT-26)
LOW_VOLATILITY = 0.15
HIGH_VOLATILITY = 0.25
# Les deux votes dans le même sens : un régime marqué
STRONG_SCORE = 2


@dataclass(frozen=True, slots=True)
class MarketBreadth:
    advancing: int
    declining: int
    unchanged: int

    @property
    def advancing_share(self) -> float | None:
        """Part des hausses parmi les instruments qui ont bougé ; aucune si rien n'a bougé."""
        moved = self.advancing + self.declining
        return None if moved == 0 else self.advancing / moved


def market_breadth(day_changes: Iterable[float]) -> MarketBreadth:
    """F-MKT-23 : chaque variation du jour compte une hausse (> 0), une baisse (< 0) ou rien."""
    advancing = declining = unchanged = 0
    for change in day_changes:
        if change > 0:
            advancing += 1
        elif change < 0:
            declining += 1
        else:
            unchanged += 1
    return MarketBreadth(advancing, declining, unchanged)


def realized_volatility(closes: Sequence[float], sessions: int = PULSE_SESSIONS) -> float | None:
    """F-MKT-24 : écart-type des `sessions` derniers rendements simples, annualisé (√252).
    Il faut `sessions + 1` clôtures ; sinon aucune mesure."""
    if len(closes) < sessions + 1:
        return None
    return annualized_volatility(simple_returns(closes[-(sessions + 1) :]))


def trend_return(closes: Sequence[float], sessions: int = PULSE_SESSIONS) -> float | None:
    """F-MKT-25 : rendement simple de la clôture d'il y a `sessions` séances à la dernière."""
    if len(closes) < sessions + 1 or closes[-(sessions + 1)] <= 0:
        return None
    return closes[-1] / closes[-(sessions + 1)] - 1


class RegimeDirection(StrEnum):
    RISING = "RISING"
    FALLING = "FALLING"
    NEUTRAL = "NEUTRAL"


class RegimeStrength(StrEnum):
    MODERATE = "MODERATE"
    STRONG = "STRONG"


class VolatilityLevel(StrEnum):
    LOW = "LOW"
    NORMAL = "NORMAL"
    HIGH = "HIGH"


@dataclass(frozen=True, slots=True)
class MarketRegime:
    direction: RegimeDirection
    # Aucune force pour un régime neutre
    strength: RegimeStrength | None
    volatility_level: VolatilityLevel | None
    # Somme des votes de la largeur et de la tendance, de -2 à +2
    score: int
    advancing_share: float | None
    index_trend: float | None
    volatility: float | None


def volatility_level(volatility: float | None) -> VolatilityLevel | None:
    if volatility is None:
        return None
    if volatility < LOW_VOLATILITY:
        return VolatilityLevel.LOW
    if volatility > HIGH_VOLATILITY:
        return VolatilityLevel.HIGH
    return VolatilityLevel.NORMAL


# Une mesure calculée en flottants (2 % peut donner 0,01999999…) est arrondie avant d'être comparée
# à son seuil : une borne exacte vote toujours (relecture n° 2)
VOTE_PRECISION = 9


def _vote(value: float, rise_at: float, fall_at: float) -> int:
    value = round(value, VOTE_PRECISION)
    if value >= rise_at:
        return 1
    if value <= fall_at:
        return -1
    return 0


def market_regime(
    breadth: MarketBreadth, index_trends: Sequence[float], volatility: float | None
) -> MarketRegime | None:
    """F-MKT-26 : la largeur et la tendance moyenne des grands indices votent chacune -1, 0 ou +1 ;
    leur somme donne le sens (> 0 haussier, < 0 baissier, 0 neutre) et la force (2 : marqué, 1 :
    modéré). La volatilité ne vote pas : elle qualifie le régime. Aucun régime sans aucune des deux
    mesures."""
    share = breadth.advancing_share
    trend = fmean(index_trends) if index_trends else None
    votes = [
        *([] if share is None else [_vote(share, BROAD_RISE_SHARE, BROAD_FALL_SHARE)]),
        *([] if trend is None else [_vote(trend, TREND_THRESHOLD, -TREND_THRESHOLD)]),
    ]
    if not votes:
        return None
    score = sum(votes)
    direction = (
        RegimeDirection.RISING
        if score > 0
        else RegimeDirection.FALLING
        if score < 0
        else RegimeDirection.NEUTRAL
    )
    strength = (
        None
        if direction is RegimeDirection.NEUTRAL
        else RegimeStrength.STRONG
        if abs(score) == STRONG_SCORE
        else RegimeStrength.MODERATE
    )
    return MarketRegime(
        direction=direction,
        strength=strength,
        volatility_level=volatility_level(volatility),
        score=score,
        advancing_share=share,
        index_trend=trend,
        volatility=volatility,
    )
