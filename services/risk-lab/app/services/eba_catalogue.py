"""Les banques de l'EBA, leur scénario adverse, la comparaison à l'EBA et son recalage
(EXT-172, EXT-173).

Lus dans `app/data/eba-banks.csv`, `app/data/eba-exposures.csv` et `app/data/eba-adverse-2025.csv`,
écrits par `app.commands.build_eba_panel` ; sources, dates et licences dans `app/data/README.md`.
"""

import csv
from collections import defaultdict
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.domain.bank_panel import Bank, IndicatorCode
from app.domain.eba_banks import (
    EbaBank,
    SupervisoryComparison,
    adverse_scenario,
    eba_bank,
    is_complete,
)
from app.domain.eba_channels import BankChannels, exposure_channels
from app.domain.stress_attribution import shock_contributions
from app.domain.stress_chain import project
from app.domain.stress_scenarios import Scenario, ShockVariable
from app.domain.supervisory_results import Authority
from app.ml.eba_recalibration import Recalibration, recalibrate
from app.ml.reference_satellite import reference_sensitivity
from app.services.supervisory_catalogue import results_of

DATA = Path(__file__).resolve().parents[1] / "data"
BANKS_FILE = DATA / "eba-banks.csv"
EXPOSURES_FILE = DATA / "eba-exposures.csv"
SCENARIO_FILE = DATA / "eba-adverse-2025.csv"
YEARS = ("2025", "2026", "2027")
PERCENT = 100.0
LEI_PREFIX = "LEI "


@dataclass(frozen=True)
class InternationalBank:
    bank: Bank
    lei: str
    country: str


@lru_cache(maxsize=1)
def adverse_paths() -> dict[str, dict[ShockVariable, tuple[float, ...]]]:
    paths: dict[str, dict[ShockVariable, tuple[float, ...]]] = defaultdict(dict)
    with SCENARIO_FILE.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            paths[row["country"]][ShockVariable(row["variable"])] = tuple(
                float(row[year]) for year in YEARS
            )
    return dict(paths)


def _eba_banks() -> list[EbaBank]:
    items: dict[str, dict[str, float]] = defaultdict(dict)
    names: dict[str, tuple[str, str]] = {}
    with BANKS_FILE.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            items[row["lei"]][row["code"]] = float(row["value"])
            names[row["lei"]] = (row["name"], row["country"])
    return [EbaBank(lei, *names[lei], values) for lei, values in items.items()]


@lru_cache(maxsize=1)
def international_banks() -> tuple[InternationalBank, ...]:
    """Les banques de l'EBA au profil complet et au pays couvert par le scénario de l'ESRB."""
    paths = adverse_paths()
    return tuple(
        InternationalBank(eba_bank(bank), bank.lei, bank.country)
        for bank in _eba_banks()
        if is_complete(bank) and bank.country in paths
    )


def scenario_of(country: str) -> Scenario:
    return adverse_scenario(country, adverse_paths()[country])


@lru_cache(maxsize=1)
def supervisory_comparisons() -> tuple[SupervisoryComparison, ...]:
    """F-ST-31 : notre baisse de CET1 et celle de l'EBA, banque par banque, au même scénario."""
    published = {
        result.identifier.removeprefix(LEI_PREFIX): result for result in results_of(Authority.EBA)
    }
    sensitivity = reference_sensitivity()
    code = IndicatorCode.SOLVENCY_RATIO
    comparisons = []
    for item in international_banks():
        result = published.get(item.lei)
        if result is None:
            continue
        scenario = scenario_of(item.country)
        projection = project(item.bank, scenario, sensitivity)
        drivers = shock_contributions(item.bank, scenario, sensitivity)
        comparisons.append(
            SupervisoryComparison(
                lei=item.lei,
                name=item.bank.name,
                country=item.country,
                eba_start=result.cet1_start * PERCENT,
                eba_minimum=result.cet1_min * PERCENT,
                our_start=projection.start[code] * PERCENT,
                our_minimum=min(year.indicators[code] for year in projection.years) * PERCENT,
                main_driver=ShockVariable(drivers[0].code) if drivers else None,
            )
        )
    return tuple(sorted(comparisons, key=lambda item: item.name))


def _exposures() -> dict[str, dict[str, float]]:
    exposures: dict[str, dict[str, float]] = defaultdict(dict)
    with EXPOSURES_FILE.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            exposures[row["lei"]][row["code"]] = float(row["value"])
    return dict(exposures)


@lru_cache(maxsize=1)
def supervisory_recalibration() -> Recalibration:
    """F-ST-32 : notre chaîne recalée sur les expositions publiées, validée hors échantillon."""
    paths = adverse_paths()
    exposures = _exposures()
    items = {bank.lei: bank.items for bank in _eba_banks()}
    banks = [
        BankChannels(
            lei=item.lei,
            name=item.name,
            country=item.country,
            eba_depletion=item.eba_depletion,
            values=exposure_channels(
                items[item.lei],
                exposures.get(item.lei, {}),
                paths[item.country],
                paths,
                item.our_depletion,
            ),
        )
        for item in supervisory_comparisons()
    ]
    return recalibrate(banks)
