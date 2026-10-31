"""Taux des titres du Trésor américain à maturité constante (Réserve fédérale, publication H.15).

Remplace FRED, dont les conditions interdisent l'entraînement de modèles (ADR-020).
"""

from datetime import date
from pathlib import Path

import pandas as pd

from floorlight_datasets.dataset import Dataset, Table
from floorlight_datasets.download import Downloader
from floorlight_datasets.quality import (
    QualityReport,
    Severity,
    allowed_values,
    dates,
    duplicates,
    missing_values,
    units,
    value_range,
)

SOURCE = "Board of Governors of the Federal Reserve System, H.15 Selected Interest Rates"
LICENCE = "domaine public (données de la Réserve fédérale), source citée"
URL = "https://www.federalreserve.gov/datadownload/Output.aspx"
# Le « paquet » des 11 maturités constantes, de 1 mois à 30 ans, en un seul CSV
PARAMETERS = {
    "rel": "H15",
    "series": "bf17364827e38702b42a58cf8eaa3f78",
    "lastobs": "",
    "from": "",
    "to": "",
    "filetype": "csv",
    "label": "include",
    "layout": "seriescolumn",
    "type": "package",
}
RAW_FILE = "h15-treasury-constant-maturities.csv"
# Lignes d'en-tête : description, unité, multiplicateur, devise, identifiant
HEADER_ROWS = 5
UNIT_ROW = 1
EXPECTED_UNIT = "Percent:_Per_Year"
NO_DATA = "ND"
FIRST_DATE = "1962-01-02"
MATURITY_MONTHS = {
    "RIFLGFCM01_N.B": 1,
    "RIFLGFCM03_N.B": 3,
    "RIFLGFCM06_N.B": 6,
    "RIFLGFCY01_N.B": 12,
    "RIFLGFCY02_N.B": 24,
    "RIFLGFCY03_N.B": 36,
    "RIFLGFCY05_N.B": 60,
    "RIFLGFCY07_N.B": 84,
    "RIFLGFCY10_N.B": 120,
    "RIFLGFCY20_N.B": 240,
    "RIFLGFCY30_N.B": 360,
}
# Plus haut historique : 17,3 % (septembre 1981) ; quelques taux courts négatifs en 2020-2021
LOWEST_RATE = -1.0
HIGHEST_RATE = 20.0


def download(downloader: Downloader) -> None:
    downloader.fetch(RAW_FILE, URL, source=SOURCE, licence=LICENCE, parameters=PARAMETERS)


def prepare(raw: Path, today: date) -> list[Table]:
    header = pd.read_csv(raw / RAW_FILE, nrows=HEADER_ROWS, header=None, dtype=str)
    wide = pd.read_csv(raw / RAW_FILE, skiprows=HEADER_ROWS, na_values=[NO_DATA])
    long = wide.melt(id_vars="Time Period", var_name="series", value_name="rate_percent")
    report = QualityReport(dataset="fed-h15", rows=len(long))
    report.add(units(header.iloc[UNIT_ROW, 1:].tolist(), EXPECTED_UNIT))
    # « ND » : jour sans cotation (férié) ; série pas encore créée (1 mois avant 2001…)
    report.add(
        missing_values(
            long,
            ["rate_percent"],
            allowed_share=0.5,
            severity=Severity.WARNING,
            name="jours sans cotation (ND) et séries pas encore créées",
        )
    )
    rates = long.dropna(subset=["rate_percent"]).rename(columns={"Time Period": "date"})
    rates["date"] = pd.to_datetime(rates["date"])
    rates["maturity_months"] = rates["series"].map(MATURITY_MONTHS)
    report.add(allowed_values(rates, "series", MATURITY_MONTHS))
    report.add(duplicates(rates, ["series", "date"]))
    report.add(dates(rates, "date", first=FIRST_DATE, last=today.isoformat(), group=["series"]))
    report.add(value_range(rates, "rate_percent", minimum=LOWEST_RATE, maximum=HIGHEST_RATE))
    report.rows = len(rates)
    return [Table("treasury_constant_maturities", rates.reset_index(drop=True), report)]


DATASET = Dataset("fed-h15", "ai/markets/fed-h15", download, prepare)
