"""Indicateurs macroéconomiques des zones des devises cotées (UI-06, ANA-02, ADR-007 D14).

Quatre indicateurs, des taux :
- taux directeur de la banque centrale (fin de mois) ;
- inflation : hausse des prix à la consommation sur un an ;
- taux de chômage (corrigé des variations saisonnières) ;
- croissance du PIB en volume sur un an.

Comme tous les taux du code, ils sont décimaux (0.03875) ; les sources les publient en pourcentage
(3,875 %) et l'interface les affiche ainsi (docs/formules.md, conventions).

Les six zones sont celles des paires de devises du catalogue (EUR, USD, GBP, JPY, CHF, TND).

Un taux directeur relevé chaque jour (Fed de New York, Banque centrale de Tunisie, étape 3)
complète le mois en cours : sa période est le mois, `observed_on` le jour du dernier chiffre
connu. `source_updated_on` est la date de mise à jour annoncée par la source, quand sa licence
demande de l'afficher (Institut National de la Statistique).
"""

import calendar
from dataclasses import dataclass
from datetime import date
from enum import StrEnum

MONTHS_PER_QUARTER = 3
DECEMBER = 12
PERCENT = 100
# Les sources publient jusqu'à 6 décimales en pourcentage, soit 8 en décimal.
RATE_DECIMALS = 8


class Zone(StrEnum):
    US = "US"
    EUROZONE = "EA"
    UNITED_KINGDOM = "GB"
    JAPAN = "JP"
    SWITZERLAND = "CH"
    TUNISIA = "TN"


ZONE_CURRENCY = {
    Zone.US: "USD",
    Zone.EUROZONE: "EUR",
    Zone.UNITED_KINGDOM: "GBP",
    Zone.JAPAN: "JPY",
    Zone.SWITZERLAND: "CHF",
    Zone.TUNISIA: "TND",
}


class MacroIndicatorKind(StrEnum):
    POLICY_RATE = "POLICY_RATE"
    INFLATION = "INFLATION"
    UNEMPLOYMENT = "UNEMPLOYMENT"
    GDP_GROWTH = "GDP_GROWTH"


class Frequency(StrEnum):
    MONTHLY = "M"
    QUARTERLY = "Q"
    ANNUAL = "A"


# La plus fréquente d'abord : un chiffre mensuel est plus récent qu'un chiffre annuel.
FREQUENCY_PREFERENCE = (Frequency.MONTHLY, Frequency.QUARTERLY, Frequency.ANNUAL)


@dataclass(frozen=True, slots=True)
class MacroObservation:
    zone: Zone
    kind: MacroIndicatorKind
    frequency: Frequency
    period: str
    value: float
    source: str
    # Mois en cours lu chaque jour : le jour du dernier chiffre connu
    observed_on: date | None = None
    # Date de mise à jour annoncée par la source (licence de l'INS : à citer)
    source_updated_on: date | None = None

    @property
    def period_end(self) -> date:
        return period_end(self.period)


def rate_from_percent(text: str) -> float:
    """Chiffre publié en pourcentage → taux décimal : « 3.875 » → 0.03875."""
    return round(float(text) / PERCENT, RATE_DECIMALS)


def period_end(period: str) -> date:
    """Dernier jour d'une période : « 2026-09 » → 30/09/2026, « 2026-Q2 » → 30/06/2026,
    « 2025 » → 31/12/2025. Lève ValueError pour une autre écriture."""
    if "-Q" in period:
        year_text, quarter_text = period.split("-Q")
        return _month_end(int(year_text), int(quarter_text) * MONTHS_PER_QUARTER)
    if "-" in period:
        year_text, month_text = period.split("-")
        return _month_end(int(year_text), int(month_text))
    return _month_end(int(period), DECEMBER)


def _month_end(year: int, month: int) -> date:
    return date(year, month, calendar.monthrange(year, month)[1])


def preferred_frequency(observations: list[MacroObservation]) -> list[MacroObservation]:
    """Pour chaque zone et indicateur, seulement les observations de la fréquence la plus fine."""
    best: dict[tuple[Zone, MacroIndicatorKind], Frequency] = {}
    for observation in observations:
        key = (observation.zone, observation.kind)
        current = best.get(key)
        rank = FREQUENCY_PREFERENCE.index(observation.frequency)
        if current is None or rank < FREQUENCY_PREFERENCE.index(current):
            best[key] = observation.frequency
    return [
        observation
        for observation in observations
        if best[(observation.zone, observation.kind)] is observation.frequency
    ]


@dataclass(frozen=True, slots=True)
class MacroReading:
    """Dernier chiffre publié d'un indicateur, et le précédent pour lire la tendance."""

    latest: MacroObservation
    previous: MacroObservation | None

    @property
    def change(self) -> float | None:
        """Écart avec le chiffre précédent (F-MAC-01), décimal comme les taux : un taux passé de
        0.03625 à 0.03875 a monté de 0.0025, soit 0,25 point de pourcentage à l'affichage.
        Arrondi comme les valeurs enregistrées, sans le bruit des nombres à virgule flottante."""
        if self.previous is None:
            return None
        return round(self.latest.value - self.previous.value, RATE_DECIMALS)


def latest_readings(observations: list[MacroObservation]) -> list[MacroReading]:
    """Pour chaque zone et indicateur, le dernier chiffre et celui de la période d'avant, dans
    l'ordre des zones puis des indicateurs.

    Le dernier chiffre suit les périodes, pas l'ordre des lignes reçues (les fichiers de l'OCDE
    ne sont pas triés)."""
    by_indicator: dict[tuple[Zone, MacroIndicatorKind], list[MacroObservation]] = {}
    for observation in observations:
        by_indicator.setdefault((observation.zone, observation.kind), []).append(observation)
    readings = []
    for series in by_indicator.values():
        ordered = sorted(series, key=lambda observation: observation.period_end, reverse=True)
        readings.append(MacroReading(ordered[0], ordered[1] if len(ordered) > 1 else None))
    return sorted(readings, key=_display_order)


def _display_order(reading: MacroReading) -> tuple[int, int]:
    return (
        list(Zone).index(reading.latest.zone),
        list(MacroIndicatorKind).index(reading.latest.kind),
    )
