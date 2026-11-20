"""Le panel de banques, tiré du relevé de la BCT (`app/data/bct-secteur.csv`, ADR-037 D1)."""

import csv
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from app.domain.bank_panel import (
    BASE_YEAR,
    DEMO_BANK_CODE,
    Bank,
    BankType,
    DataOrigin,
    IndicatorCode,
    build_panel,
    indicators_of,
)
from app.domain.listed_banks import (
    LISTED_BANKS,
    FigureOrigin,
    ListedBankSource,
    ProfileFigure,
    SectorRatios,
    StatementFigure,
    listed_profile,
    sector_ratios,
)
from app.services.eba_catalogue import international_banks

DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "bct-secteur.csv"
LISTED_FILE = Path(__file__).resolve().parents[1] / "data" / "listed-banks.csv"
SECTOR_CODE = "CONVENTIONAL-SECTOR"
ISLAMIC_CODE = "ISLAMIC-SECTOR"
BCT_GROUPS = frozenset({SECTOR_CODE, ISLAMIC_CODE})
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
class ListedBank:
    """Une banque cotée : ses états financiers, et l'origine de chaque ligne de son profil."""

    source: ListedBankSource
    figures: list[ProfileFigure]


@dataclass(frozen=True)
class UntestedListedBank:
    """Une banque cotée que le simulateur ne stresse pas : ses chiffres lus et la raison."""

    source: ListedBankSource
    statements: list[StatementFigure]


@dataclass(frozen=True)
class BankCatalogue:
    banks: list[Bank]
    # Ce que la BCT publie pour chaque groupe, année par année
    reported: dict[str, list[ReportedFigure]]
    # Les banques cotées, par code (EXT-171)
    listed: dict[str, ListedBank] = field(default_factory=dict)
    # Les banques synthétiques que les banques cotées remplacent : retrouvées pour les tests
    # passés, plus proposées (ADR-095 D4)
    retired: list[Bank] = field(default_factory=list)
    # Les banques du stress test européen : stressables, hors du panel tunisien (EXT-172)
    international: list[Bank] = field(default_factory=list)
    # Les banques cotées non stressées, chacune avec sa raison (ADR-095 D6)
    untested: list[UntestedListedBank] = field(default_factory=list)

    def is_launchable(self, code: str) -> bool:
        """Une vraie banque, un groupe de la BCT, ou la banque de la démonstration (EXT-181)."""
        return code == DEMO_BANK_CODE or all(bank.code != code for bank in self.retired)

    def find(self, code: str) -> Bank | None:
        banks = [*self.banks, *self.retired, *self.international]
        return next((bank for bank in banks if bank.code == code), None)

    def reported_of(self, bank: Bank) -> list[ReportedFigure]:
        """Seuls les deux groupes de la BCT ont un historique publié par la BCT."""
        if bank.code not in BCT_GROUPS:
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


def _read_listed(path: Path) -> dict[str, dict[str, StatementFigure]]:
    banks: dict[str, dict[str, StatementFigure]] = {}
    with path.open(encoding="utf-8", newline="") as file:
        for row in csv.DictReader(file):
            banks.setdefault(row["bank"], {})[row["code"]] = StatementFigure(
                code=row["code"],
                value=float(row["value"]),
                unit=row["unit"],
                page=int(row["page"]),
                origin=FigureOrigin(row["origin"]),
                note=row["note"],
                document=row["document"],
            )
    return banks


def _listed_banks(
    statements: dict[str, dict[str, StatementFigure]], ratios: dict[BankType, SectorRatios]
) -> list[tuple[Bank, ListedBank]]:
    banks = []
    for source in LISTED_BANKS:
        if not source.is_tested:
            continue
        profile, figures = listed_profile(statements[source.code], ratios[source.bank_type])
        estimated = tuple(
            f"{item.label} : {item.method}."
            for item in figures
            if item.origin is FigureOrigin.ESTIMATED
        )
        bank = Bank(
            source.code,
            source.short_name,
            source.bank_type,
            DataOrigin.REPORTED,
            profile,
            estimated,
        )
        banks.append((bank, ListedBank(source, figures)))
    return banks


@lru_cache(maxsize=1)
def load_catalogue(path: Path = DATA_FILE, listed_path: Path = LISTED_FILE) -> BankCatalogue:
    """Les fichiers font partie de l'image : ils ne changent pas tant que le service tourne."""
    reported = _read(path)
    panel = build_panel(_of_base_year(reported[SECTOR]), _of_base_year(reported[ISLAMIC]))
    groups_by_code = {bank.code: bank for bank in panel}
    ratios = {
        BankType.CONVENTIONAL: sector_ratios(groups_by_code[SECTOR_CODE].profile),
        BankType.ISLAMIC: sector_ratios(groups_by_code[ISLAMIC_CODE].profile, "groupe islamique"),
    }
    statements = _read_listed(listed_path)
    listed = _listed_banks(statements, ratios)
    untested = [
        UntestedListedBank(source, list(statements[source.code].values()))
        for source in LISTED_BANKS
        if not source.is_tested
    ]
    # Seules de vraies banques et les groupes publiés par la BCT se lancent (EXT-171, EXT-181) :
    # les six banques fictives restent lisibles pour les tests enregistrés et la démonstration
    retired = [bank for bank in panel if bank.origin is DataOrigin.SYNTHETIC]
    groups = [bank for bank in panel if bank.origin is not DataOrigin.SYNTHETIC]
    return BankCatalogue(
        banks=[*groups, *(bank for bank, _ in listed)],
        reported=reported,
        listed={bank.code: record for bank, record in listed},
        retired=retired,
        international=[item.bank for item in international_banks()],
        untested=untested,
    )


def listed_statements() -> dict[str, dict[str, StatementFigure]]:
    """Chaque ligne relevée dans les états financiers, par banque puis par code (EXT-185)."""
    return _read_listed(LISTED_FILE)


def starting_values() -> dict[str, dict[IndicatorCode, float]]:
    """Les indicateurs de départ de chaque banque du panel, par code de banque."""
    return {bank.code: indicators_of(bank.profile) for bank in load_catalogue().banks}
