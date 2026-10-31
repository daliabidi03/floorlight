"""Inflation des pays du monde, pour la carte de l'économie de la page d'accueil (ADR-022 D7).

Lecture pure des réponses de l'API de la Banque mondiale (World Development Indicators,
FP.CPI.TOTL.ZG, licence CC BY 4.0) : les agrégats (régions, groupes de revenus) sont écartés,
seuls les pays restent, avec leur dernière année publiée.
"""

import json
from dataclasses import dataclass

AGGREGATES_REGION = "NA"


@dataclass(frozen=True, slots=True)
class CountryInflation:
    country_code: str
    country_name: str
    year: int
    # Hausse des prix à la consommation sur l'année, en pourcentage (4,2 pour +4,2 %)
    percent: float


def countries_of(text: str) -> set[str]:
    """Codes ISO 3166-1 alpha-3 des pays de la liste de la Banque mondiale, agrégats écartés."""
    _page, rows = json.loads(text)
    return {row["id"] for row in rows if row["region"]["id"] != AGGREGATES_REGION}


def inflation_of(text: str, countries: set[str]) -> list[CountryInflation]:
    """La dernière inflation publiée de chaque pays ; un pays sans valeur n'est pas donné."""
    _page, rows = json.loads(text)
    return [
        CountryInflation(
            country_code=row["countryiso3code"],
            country_name=row["country"]["value"],
            year=int(row["date"]),
            percent=float(row["value"]),
        )
        for row in rows or []
        if row["countryiso3code"] in countries and row["value"] is not None
    ]
