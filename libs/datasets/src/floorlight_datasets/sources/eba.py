"""Autorité bancaire européenne (EBA) : exercice de transparence 2025 (données réelles de 120
banques, septembre 2024 à juin 2025) et test de résistance 2025 (64 banques, scénarios de base et
adverse jusqu'en 2027). Réutilisation libre avec mention de la source (politique de l'EBA).
"""

from datetime import date
from pathlib import Path

import pandas as pd

from floorlight_datasets.dataset import Dataset, Table
from floorlight_datasets.download import Downloader
from floorlight_datasets.quality import (
    Check,
    QualityReport,
    Severity,
    allowed_values,
    duplicates,
    magnitude,
    missing_values,
)

SOURCE = "European Banking Authority (EBA), EU-wide transparency exercise 2025 et stress test 2025"
LICENCE = "réutilisation autorisée avec mention de la source (conditions du site de l'EBA)"
TRANSPARENCY_URL = "https://www.eba.europa.eu/assets/TE2025/Full_database/883401/"
STRESS_TEST_URL = "https://www.eba.europa.eu/assets/st25/full_database/763451/"
# Les tables de crédit (123 Mo) et de dette souveraine (91 Mo) donnent les expositions par
# catégorie et par pays émetteur du recalage face à l'EBA (EXT-173, F-ST-32) ; elles ne sont lues
# que par `app.commands.build_eba_panel` du risk-lab, qui en tire un petit extrait versionné
TRANSPARENCY_FILES = (
    "tr_oth.csv",
    "tr_mrk.csv",
    "tr_cre.csv",
    "tr_sov.csv",
    "SDD.xlsx",
    "TR_Metadata.xlsx",
)
STRESS_TEST_FILES = ("TRA_OTH.csv", "Data_Dictionary.xlsx", "Metadata_TR.xlsx")
TRANSPARENCY_PERIODS = (202409, 202412, 202503, 202506)
# 201801 : ouverture d'IFRS 9 ; 202412 et 202503 : réel ; 2025 à 2027 : horizon du scénario
STRESS_TEST_PERIODS = (201801, 202412, 202503, 202512, 202612, 202712)
# 0 sans scénario, 1 réel, 2 base, 3 adverse, 11 réel retraité (feuille Scenario des métadonnées)
SCENARIOS = (0, 1, 2, 3, 11)
TOTAL_ASSETS_ITEM = {"transparency": 2521010, "stress_test": 2536021}
# Unité vérifiée sur la plus grande banque (BNP Paribas, environ 2 500 milliards d'euros) :
# les montants sont en millions d'euros
LARGEST_BANK_MILLION_EUR = (1e6, 1e7)
# Montants non déclarés (vides) : une banque ne remplit pas toutes les lignes
ALLOWED_EMPTY_AMOUNTS = 0.1
RENAMED = {
    "LEI_Code": "lei",
    "NSA": "country",
    "Country_code": "country",
    "Bank_name": "bank_name",
    "Period": "period",
    "Item": "item",
    "Label": "label",
    "Scenario": "scenario",
    "Amount": "amount",
}


def download(downloader: Downloader) -> None:
    for name in TRANSPARENCY_FILES:
        downloader.fetch(
            f"transparency-2025/{name}", TRANSPARENCY_URL + name, source=SOURCE, licence=LICENCE
        )
    for name in STRESS_TEST_FILES:
        downloader.fetch(
            f"stress-test-2025/{name}", STRESS_TEST_URL + name, source=SOURCE, licence=LICENCE
        )


def prepare(raw: Path, today: date) -> list[Table]:
    return [
        _transparency_other(raw / "transparency-2025/tr_oth.csv"),
        _transparency_market_risk(raw / "transparency-2025/tr_mrk.csv"),
        _stress_test(raw / "stress-test-2025/TRA_OTH.csv"),
    ]


def _read(path: Path) -> pd.DataFrame:
    return pd.read_csv(path, dtype={"LEI_Code": str}).rename(columns=RENAMED)


def _transparency_other(path: Path) -> Table:
    frame = _read(path)
    report = QualityReport(dataset="eba-transparency-2025", rows=len(frame))
    _common_checks(report, frame, TRANSPARENCY_PERIODS)
    key = ["lei", "period", "item", "ASSETS_FV", "ASSETS_Stages", "Exposure"]
    report.add(duplicates(frame, [*key, "Financial_instruments"]))
    report.add(_largest_total_assets(frame, TOTAL_ASSETS_ITEM["transparency"], period=202506))
    return Table("transparency_other", frame, report)


def _transparency_market_risk(path: Path) -> Table:
    frame = _read(path)
    report = QualityReport(dataset="eba-transparency-2025-market-risk", rows=len(frame))
    _common_checks(report, frame, TRANSPARENCY_PERIODS)
    report.add(duplicates(frame, ["lei", "period", "item", "Portfolio", "MKT_Modprod", "Mkt_risk"]))
    return Table("transparency_market_risk", frame, report)


def _stress_test(path: Path) -> Table:
    frame = _read(path)
    report = QualityReport(dataset="eba-stress-test-2025", rows=len(frame))
    _common_checks(report, frame, STRESS_TEST_PERIODS)
    report.add(allowed_values(frame, "scenario", SCENARIOS))
    report.add(duplicates(frame, ["lei", "period", "item", "scenario", "Fact_char"]))
    report.add(_largest_total_assets(frame, TOTAL_ASSETS_ITEM["stress_test"], period=202412))
    return Table("stress_test_results", frame, report)


def _common_checks(report: QualityReport, frame: pd.DataFrame, periods: tuple[int, ...]) -> None:
    report.add(missing_values(frame, ["lei", "country", "period", "item"]))
    report.add(
        missing_values(
            frame,
            ["amount"],
            allowed_share=ALLOWED_EMPTY_AMOUNTS,
            severity=Severity.WARNING,
            name="montants non déclarés",
        )
    )
    report.add(allowed_values(frame, "period", periods))


def _largest_total_assets(frame: pd.DataFrame, item: int, *, period: int) -> Check:
    rows = frame[(frame["item"] == item) & (frame["period"] == period)]
    low, high = LARGEST_BANK_MILLION_EUR
    return magnitude(
        f"unité : plus grand total du bilan ({period}), en millions d'euros",
        float(rows["amount"].max()),
        minimum=low,
        maximum=high,
    )


DATASET = Dataset("eba", "risk-lab/banking/eba-2025", download, prepare)
