"""Le catalogue des crises rejouées (EXT-163, EXT-164, ADR-095 D2) : leurs scénarios, lus dans les
séries publiées, et leurs fiches, avec les chiffres que ces séries donnent.

Les séries vivent dans `app/data/macro-world.csv`, écrit par `build_crisis_macro` : aucun appel
réseau ici.
"""

import csv
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.domain.crisis_stories import CrisisStory, story
from app.domain.historical_scenarios import EPISODES, historical_scenario
from app.domain.stress_scenarios import Scenario, ShockVariable
from app.domain.world_crises import WORLD_EPISODES, CountryYear, RateSeries, world_scenario
from app.ml.reference_satellite import macro_years

MACRO_FILE = Path(__file__).resolve().parents[1] / "data" / "macro-world.csv"
WORLD_BANK = "Banque mondiale, World Development Indicators (CC BY 4.0)"
EUROSTAT = "Eurostat, rendements des emprunts d'État à 10 ans (CC BY 4.0)"
EIA = "U.S. Energy Information Administration, Brent (domaine public)"
PERCENT = 100.0
# Les crises américaines lisent les taux à 3 mois de la Réserve fédérale (ADR-037 D6)
US_CRISIS_COUNTRY = "USA"


# D'où vient le rendement à 10 ans d'un pays (EXT-187) ; Eurostat pour les pays de la zone euro
LONG_RATE_SOURCES = {
    "GBR": "Banque d'Angleterre, série IUAAMNPY",
}


def _number(text: str) -> float | None:
    return float(text) if text else None


@lru_cache(maxsize=1)
def world_macro() -> dict[str, dict[int, CountryYear]]:
    """Les années de chaque pays, telles que publiées (une série absente reste `None`)."""
    countries: dict[str, dict[int, CountryYear]] = {}
    with MACRO_FILE.open() as source:
        for row in csv.DictReader(source):
            countries.setdefault(row["country"], {})[int(row["year"])] = CountryYear(
                gdp_growth=_number(row["gdp_growth"]),
                unemployment=_number(row["unemployment"]),
                inflation=_number(row["inflation"]),
                exchange_rate=_number(row["exchange_rate"]),
                equity_return=_number(row["equity_return"]),
                lending_rate=_number(row["lending_rate"]),
                long_rate=_number(row["long_rate"]),
                tourism_receipts=_number(row["tourism_receipts"]),
                brent_usd=_number(row["brent_usd"]),
            )
    return countries


def world_crisis_scenarios() -> list[Scenario]:
    macro = world_macro()
    return [world_scenario(episode, macro[episode.country]) for episode in WORLD_EPISODES]


@dataclass(frozen=True)
class DataFigure:
    """Un chiffre tiré des séries publiées, avec son année et sa source."""

    label: str
    value: float
    unit: str  # "%" ou "points"
    year: int
    source: str


@dataclass(frozen=True)
class CrisisSheet:
    scenario: Scenario
    story: CrisisStory
    country_code: str
    first_year: int
    rate_source: str | None
    data_figures: list[DataFigure]


def _figures(
    country: str, first_year: int, scenario: Scenario, rate: RateSeries | None
) -> list[DataFigure]:
    """Le pire de chaque série publiée pendant la crise, et la variation des marchés cumulée."""
    years = world_macro()[country]
    span = [first_year + offset for offset in range(scenario.horizon)]
    figures: list[DataFigure] = []

    def worst(label: str, read: str, is_high_bad: bool, source: str = WORLD_BANK) -> None:
        values = [
            (year, getattr(years[year], read))
            for year in span
            if getattr(years[year], read) is not None
        ]
        if values:
            year, value = (max if is_high_bad else min)(values, key=lambda item: item[1])
            figures.append(DataFigure(label, value, "%", year, source))

    worst("Croissance du PIB au plus bas", "gdp_growth", is_high_bad=False)
    worst("Chômage au plus haut", "unemployment", is_high_bad=True)
    worst("Inflation au plus haut", "inflation", is_high_bad=True)
    if rate is RateSeries.LONG_TERM:
        worst(
            "Taux des emprunts d'État à 10 ans au plus haut",
            "long_rate",
            True,
            LONG_RATE_SOURCES.get(country, EUROSTAT),
        )
    # La dépréciation est mauvaise quand elle monte ; les autres, quand elles baissent
    for label, variable, source, is_rise_bad in (
        (
            "Marchés d'actions, au plus bas depuis l'avant-crise",
            ShockVariable.EQUITY_MARKET,
            WORLD_BANK,
            False,
        ),
        (
            "Dépréciation de la monnaie face au dollar, au plus fort",
            ShockVariable.EXCHANGE_RATE,
            WORLD_BANK,
            True,
        ),
        ("Prix du pétrole, au plus bas depuis l'avant-crise", ShockVariable.OIL_PRICE, EIA, False),
        (
            "Recettes du tourisme, au plus bas depuis l'avant-crise",
            ShockVariable.TOURISM,
            WORLD_BANK,
            False,
        ),
    ):
        path = scenario.shocks.get(variable)
        if path:
            value = max(path) if is_rise_bad else min(path)
            figures.append(DataFigure(label, value, "%", span[path.index(value)], source))
    return figures


@lru_cache(maxsize=1)
def crisis_sheets() -> tuple[CrisisSheet, ...]:
    """Toutes les crises rejouées, avec leur fiche ; une crise sans fiche n'est pas montrée."""
    sheets: list[CrisisSheet] = []
    us_macro = macro_years()
    for episode in EPISODES:
        scenario = historical_scenario(episode, us_macro)
        found = story(episode.code)
        if found is not None:
            sheets.append(
                CrisisSheet(
                    scenario,
                    found,
                    US_CRISIS_COUNTRY,
                    episode.first_year,
                    "Réserve fédérale, taux à 3 mois (H.15)",
                    _figures(US_CRISIS_COUNTRY, episode.first_year, scenario, None),
                )
            )
    macro = world_macro()
    for world in WORLD_EPISODES:
        scenario = world_scenario(world, macro[world.country])
        found = story(world.code)
        if found is not None:
            rate_source = {
                RateSeries.LENDING: "Banque mondiale, taux débiteur des banques",
                RateSeries.LONG_TERM: LONG_RATE_SOURCES.get(world.country, EUROSTAT),
                RateSeries.NONE: None,
            }[world.rate]
            sheets.append(
                CrisisSheet(
                    scenario,
                    found,
                    world.country,
                    world.first_year,
                    rate_source,
                    _figures(world.country, world.first_year, scenario, world.rate),
                )
            )
    return tuple(sheets)


def crisis_sheet(code: str) -> CrisisSheet | None:
    return next((sheet for sheet in crisis_sheets() if sheet.scenario.code == code), None)
