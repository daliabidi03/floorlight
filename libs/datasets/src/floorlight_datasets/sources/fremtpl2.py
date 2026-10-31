"""freMTPL2 : 678 013 contrats d'assurance automobile responsabilité civile d'un assureur
français (un an d'observation) et les montants de leurs sinistres. Jeu de référence de la
tarification actuarielle (Dutang et Charpentier, paquet R CASdatasets), copie OpenML.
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
    duplicates,
    missing_values,
    row_count,
    rule,
    value_range,
)

SOURCE = (
    "Dutang, Charpentier, CASdatasets (freMTPL2freq, freMTPL2sev) ; "
    "copie OpenML (jeux 41214 et 41215)"
)
LICENCE = "CC0 selon OpenML ; paquet d'origine CASdatasets sous GPL (>= 2) ; auteurs cités"
FREQUENCY_URL = "https://data.openml.org/datasets/0004/41214/dataset_41214.pq"
SEVERITY_URL = "https://data.openml.org/datasets/0004/41215/dataset_41215.pq"
FREQUENCY_FILE = "freMTPL2freq.parquet"
SEVERITY_FILE = "freMTPL2sev.parquet"
# Documentation de CASdatasets : 677 991 contrats ; la copie OpenML en compte 678 013
DOCUMENTED_POLICIES = 677_991
ROWS_TOLERANCE = 100
AREAS = ("A", "B", "C", "D", "E", "F")
FUELS = ("Regular", "Diesel")
# Bornes du dictionnaire des variables (CASdatasets)
BONUS_MALUS = (50, 350)
DRIVER_AGE = (18, 100)
# Durée d'exposition en années : au plus un an, à quelques erreurs connues de la source près
MAX_EXPOSURE_YEARS = 1.0


def download(downloader: Downloader) -> None:
    downloader.fetch(FREQUENCY_FILE, FREQUENCY_URL, source=SOURCE, licence=LICENCE)
    downloader.fetch(SEVERITY_FILE, SEVERITY_URL, source=SOURCE, licence=LICENCE)


def prepare(raw: Path, today: date) -> list[Table]:
    policies = pd.read_parquet(raw / FREQUENCY_FILE)
    claims = pd.read_parquet(raw / SEVERITY_FILE)
    # Identifiants stockés en nombres décimaux par OpenML : ce sont des entiers
    policies["IDpol"] = policies["IDpol"].astype("int64")
    claims["IDpol"] = claims["IDpol"].astype("int64")
    for column in ("Area", "VehBrand", "Region"):
        policies[column] = policies[column].astype(str)
    return [_policies(policies), _claims(claims, policies)]


def _policies(frame: pd.DataFrame) -> Table:
    report = QualityReport(dataset="fremtpl2-policies", rows=len(frame))
    report.add(missing_values(frame, list(frame.columns)))
    report.add(duplicates(frame, ["IDpol"]))
    report.add(row_count(frame, expected=DOCUMENTED_POLICIES, tolerance=ROWS_TOLERANCE))
    report.add(value_range(frame, "ClaimNb", minimum=0))
    report.add(value_range(frame, "Exposure", minimum=0))
    report.add(
        rule(
            frame,
            "exposition d'au plus un an",
            frame["Exposure"] <= MAX_EXPOSURE_YEARS,
            severity=Severity.WARNING,
        )
    )
    report.add(value_range(frame, "DrivAge", minimum=DRIVER_AGE[0], maximum=DRIVER_AGE[1]))
    report.add(value_range(frame, "BonusMalus", minimum=BONUS_MALUS[0], maximum=BONUS_MALUS[1]))
    report.add(value_range(frame, "Density", minimum=0))
    report.add(allowed_values(frame, "Area", AREAS))
    report.add(allowed_values(frame, "VehGas", FUELS))
    return Table("policies", frame, report)


def _claims(frame: pd.DataFrame, policies: pd.DataFrame) -> Table:
    report = QualityReport(dataset="fremtpl2-claims", rows=len(frame))
    report.add(missing_values(frame, ["IDpol", "ClaimAmount"]))
    report.add(value_range(frame, "ClaimAmount", minimum=0))
    # Écarts connus de la source : sinistres sans contrat, contrats sinistrés sans montant,
    # nombres de sinistres différents. Gardés et signalés ; leur traitement se décide en Phase 9
    report.add(
        rule(
            frame,
            "sinistre relié à un contrat",
            frame["IDpol"].isin(policies["IDpol"]),
            severity=Severity.WARNING,
        )
    )
    with_claims = policies[policies["ClaimNb"] > 0]
    report.add(
        rule(
            with_claims,
            "contrat sinistré qui a un montant",
            with_claims["IDpol"].isin(frame["IDpol"]),
            severity=Severity.WARNING,
        )
    )
    counted = frame.groupby("IDpol").size()
    declared = policies.set_index("IDpol")["ClaimNb"].reindex(counted.index)
    report.add(
        rule(
            pd.DataFrame({"IDpol": counted.index}),
            "montants aussi nombreux que les sinistres déclarés",
            pd.Series((counted == declared).to_numpy()),
            severity=Severity.WARNING,
        )
    )
    return Table("claims", frame, report)


DATASET = Dataset("fremtpl2", "risk-lab/actuarial/fremtpl2", download, prepare)
