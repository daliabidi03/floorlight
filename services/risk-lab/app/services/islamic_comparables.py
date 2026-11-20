"""Les banques islamiques comparables (EXT-185) : les deux vraies banques islamiques tunisiennes du
simulateur et, du Golfe, Dubai Islamic Bank, lue dans ses états financiers audités 2024.

Une comparable du Golfe n'est pas stressée : son bilan est en dirhams et ne suit pas le plan de
comptes des banques tunisiennes que la chaîne demande (ADR-097 D3). Elle sert de repère pour le
profil non conventionnel : taille, part des financements, fonds propres, rentabilité, solvabilité.
Chaque chiffre porte sa page ; aucun n'est estimé.
"""

import csv
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.services.bank_catalogue import listed_statements, load_catalogue

DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "islamic-comparables.csv"
TUNISIAN_CODES = ("TN-WIFAK", "TN-ZITOUNA")
# Les lignes des banques tunisiennes, telles que relevées dans leurs états financiers
TUNISIAN_LINES = {
    "TOTAL_ASSETS": "Total des actifs",
    "FINANCING": "Créances sur la clientèle (nettes)",
    "EQUITY": "Capitaux propres",
    "NET_INCOME": "Résultat net",
}


@dataclass(frozen=True)
class ComparableFigure:
    code: str
    value: float
    unit: str
    page: int | None
    origin: str
    note: str


@dataclass(frozen=True)
class IslamicComparable:
    code: str
    name: str
    country: str
    currency: str
    authority: str
    source_name: str
    source_url: str
    is_stressed: bool
    figures: tuple[ComparableFigure, ...]

    def value_of(self, code: str) -> float | None:
        return next((item.value for item in self.figures if item.code == code), None)

    @property
    def return_on_equity(self) -> float | None:
        """Résultat net ÷ capitaux propres de fin d'année, calculé ici sur les chiffres publiés."""
        income, equity = self.value_of("NET_INCOME"), self.value_of("EQUITY")
        return None if income is None or not equity else income / equity

    @property
    def financing_share(self) -> float | None:
        """Financements nets ÷ total des actifs."""
        financing, assets = self.value_of("FINANCING"), self.value_of("TOTAL_ASSETS")
        return None if financing is None or not assets else financing / assets


DIB = (
    "AE-DIB",
    "Dubai Islamic Bank",
    "AE",
    "AED",
    "DFM",
    "Dubai Islamic Bank, états financiers consolidés audités au 31/12/2024 (publiés le "
    "11/02/2025 sur le site du Dubai Financial Market)",
    "https://feeds.dfm.ae/documents/2025/Feb/11/4544fdaa-d898-496a-8880-7e04d80470c9/"
    "DIB%20FS%20-%20Dec%202024%20-%20English.pdf",
)


def _gulf(path: Path) -> list[IslamicComparable]:
    with path.open(encoding="utf-8", newline="") as file:
        rows = list(csv.DictReader(file))
    code, name, country, currency, authority, source_name, url = DIB
    figures = tuple(
        ComparableFigure(
            row["code"],
            float(row["value"]),
            row["unit"],
            int(row["page"]),
            row["origin"],
            row["note"],
        )
        for row in rows
        if row["bank"] == code
    )
    return [
        IslamicComparable(
            code, name, country, currency, authority, source_name, url, False, figures
        )
    ]


def _tunisian() -> list[IslamicComparable]:
    catalogue = load_catalogue()
    statements = listed_statements()
    comparables = []
    for code in TUNISIAN_CODES:
        listed = catalogue.listed[code]
        by_label = {item.label: item for item in listed.figures}
        figures = [
            ComparableFigure(
                key,
                by_label[label].value,
                "MDT",
                by_label[label].pages[0] if by_label[label].pages else None,
                by_label[label].origin.value,
                by_label[label].method,
            )
            for key, label in TUNISIAN_LINES.items()
        ]
        # Le total des dépôts et la solvabilité, tels que relevés (états financiers, rapport annuel)
        for key in ("DEPOSITS", "SOLVENCY_RATIO"):
            line = statements[code][key]
            figures.append(
                ComparableFigure(
                    key, line.value, line.unit, line.page, line.origin.value, line.note
                )
            )
        comparables.append(
            IslamicComparable(
                code=code,
                name=listed.source.short_name,
                country="TN",
                currency="TND",
                authority="CMF",
                source_name=f"{listed.source.short_name}, {listed.source.document}",
                source_url=listed.source.url,
                is_stressed=True,
                figures=tuple(figures),
            )
        )
    return comparables


@lru_cache(maxsize=1)
def islamic_comparables(path: Path = DATA_FILE) -> tuple[IslamicComparable, ...]:
    return (*_tunisian(), *_gulf(path))
