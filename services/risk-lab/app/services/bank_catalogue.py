"""Le panel de banques, tiré du relevé de la BCT (`app/data/bct-secteur.csv`, ADR-037 D1)."""

import csv
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.domain.bank_panel import (
    BASE_YEAR,
    Bank,
    BankType,
    DataOrigin,
    IndicatorCode,
    build_panel,
    indicators_of,
)

DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "bct-secteur.csv"
SOURCE_NAME = f"Banque centrale de Tunisie, Rapport annuel sur la supervision bancaire {BASE_YEAR}"
SOURCE_URL = f"https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_{BASE_YEAR}.pdf"
SOURCE_LICENCE = f"Usage personnel, source citée ; chiffres de {BASE_YEAR} provisoires selon la BCT"
SECTOR = "SECTOR"
ISLAMIC = "ISLAMIC"


@dataclass(frozen=True)
class ReportedFigure:
    """Un chiffre tel que publié, avec son tableau et sa page."""

    year: int
    code: str
    value: float
    unit: str
    table: str
    page: int


@dataclass(frozen=True)
class BankCatalogue:
    banks: list[Bank]
    # Ce que la BCT publie pour chaque groupe, année par année
    reported: dict[str, list[ReportedFigure]]

    def find(self, code: str) -> Bank | None:
        return next((bank for bank in self.banks if bank.code == code), None)

    def reported_of(self, bank: Bank) -> list[ReportedFigure]:
        """Seul un profil réel a un historique publié : une banque synthétique n'en a pas."""
        if bank.origin is DataOrigin.SYNTHETIC:
            return []
        return self.reported[ISLAMIC if bank.bank_type is BankType.ISLAMIC else SECTOR]


def _read(path: Path) -> dict[str, list[ReportedFigure]]:
    groups: dict[str, list[ReportedFigure]] = {SECTOR: [], ISLAMIC: []}
    with path.open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            groups[row["group"]].append(
                ReportedFigure(
                    year=int(row["year"]),
                    code=row["code"],
                    value=float(row["value"]),
                    unit=row["unit"],
                    table=row["table"],
                    page=int(row["page"]),
                )
            )
    return groups


def _of_base_year(figures: list[ReportedFigure]) -> dict[str, float]:
    return {item.code: item.value for item in figures if item.year == BASE_YEAR}


@lru_cache(maxsize=1)
def load_catalogue(path: Path = DATA_FILE) -> BankCatalogue:
    """Le fichier fait partie de l'image : il ne change pas tant que le service tourne."""
    reported = _read(path)
    banks = build_panel(_of_base_year(reported[SECTOR]), _of_base_year(reported[ISLAMIC]))
    return BankCatalogue(banks, reported)


def starting_values() -> dict[str, dict[IndicatorCode, float]]:
    """Les indicateurs de départ de chaque banque du panel, par code de banque."""
    return {bank.code: indicators_of(bank.profile) for bank in load_catalogue().banks}
