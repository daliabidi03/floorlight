"""Correction des erreurs manifestes de l'historique des devises (ADR-007 D9, F-MKT-14).

Les fichiers publics contiennent quelques valeurs impossibles, constatées à l'import :
- une journée entière décalée (EUR/USD à 1,49 le 08/12/2008, entre 1,27 et 1,29) ;
- une mèche absurde (EUR/GBP à 0,0066 le 17/03/2008, pour une clôture à 0,788) ;
- de 2022 à 2025 surtout, une clôture égale à l'ouverture : la valeur publiée est celle de
  l'ouverture (vérifié : le lendemain tombe dans la fourchette du jour dans 74 % des cas, la
  veille dans 44 % seulement).

Trois règles simples, appliquées aux seules devises (là où ces erreurs ont été vues) :
1. journée isolée : sa clôture s'écarte de plus de 10 % de la veille et du lendemain, alors que
   la veille et le lendemain sont à moins de 3 % l'un de l'autre → la journée est retirée ;
2. clôture manquante : ouverture = clôture alors que le cours a bougé (plus haut > plus bas) →
   la clôture devient l'ouverture du jour suivant (marché continu : une journée finit où la
   suivante commence) ;
3. mèche aberrante : un plus bas sous 65 % du corps de la bougie (ou un plus haut au-delà de
   1/0,65) → ramené au corps. Aucune devise majeure n'a perdu 35 % en une séance : le record,
   le franc suisse le 15/01/2015 (-28 %), est conservé.

Chaque correction est rendue, pour être affichée dans le rapport d'import (règle d'or 6).
"""

import itertools
from dataclasses import dataclass, replace
from datetime import date
from decimal import Decimal

from app.domain.candles import Candle

ISOLATED_JUMP = Decimal("0.10")
NEIGHBOURS_AGREE = Decimal("0.03")
WICK_FLOOR = Decimal("0.65")


@dataclass(frozen=True, slots=True)
class Correction:
    day: date
    rule: str


def _relative_gap(first: Decimal, second: Decimal) -> Decimal:
    return abs(first - second) / second


def remove_isolated_days(candles: list[Candle]) -> tuple[list[Candle], list[Correction]]:
    """Règle 1 : retire les journées dont la clôture saute puis revient aussitôt."""
    removed = set()
    for previous, current, following in zip(candles, candles[1:], candles[2:], strict=False):
        if (
            _relative_gap(current.close, previous.close) > ISOLATED_JUMP
            and _relative_gap(current.close, following.close) > ISOLATED_JUMP
            and _relative_gap(following.close, previous.close) < NEIGHBOURS_AGREE
        ):
            removed.add(current.open_time)
    kept = [candle for candle in candles if candle.open_time not in removed]
    corrections = [Correction(moment.date(), "journée isolée retirée") for moment in removed]
    return kept, sorted(corrections, key=lambda correction: correction.day)


def rebuild_missing_closes(candles: list[Candle]) -> tuple[list[Candle], list[Correction]]:
    """Règle 2 : ouverture = clôture un jour où le cours a bougé → clôture = ouverture suivante."""
    rebuilt = []
    corrections = []
    for current, following in zip(candles, [*candles[1:], None], strict=True):
        if following is not None and current.open == current.close and current.high > current.low:
            close = following.open
            current = replace(
                current, close=close, high=max(current.high, close), low=min(current.low, close)
            )
            corrections.append(Correction(current.open_time.date(), "clôture reconstruite"))
        rebuilt.append(current)
    return rebuilt, corrections


def clip_aberrant_wicks(candles: list[Candle]) -> tuple[list[Candle], list[Correction]]:
    """Règle 3 : ramène au corps de la bougie un plus bas ou un plus haut impossible."""
    cleaned = []
    corrections = []
    for candle in candles:
        body_low = min(candle.open, candle.close)
        body_high = max(candle.open, candle.close)
        low = body_low if candle.low < body_low * WICK_FLOOR else candle.low
        high = body_high if candle.high * WICK_FLOOR > body_high else candle.high
        if (low, high) != (candle.low, candle.high):
            corrections.append(Correction(candle.open_time.date(), "mèche aberrante corrigée"))
        cleaned.append(replace(candle, low=low, high=high))
    return cleaned, corrections


def clean_currency_history(candles: list[Candle]) -> tuple[list[Candle], list[Correction]]:
    """Applique les trois règles ; rend l'historique corrigé et la liste des corrections."""
    without_isolated, removed = remove_isolated_days(candles)
    with_closes, rebuilt = rebuild_missing_closes(without_isolated)
    cleaned, clipped = clip_aberrant_wicks(with_closes)
    corrections = sorted(itertools.chain(removed, rebuilt, clipped), key=lambda item: item.day)
    return cleaned, corrections
