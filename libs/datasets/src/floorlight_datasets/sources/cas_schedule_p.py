"""Base CAS Loss Reserving (Schedule P) : triangles de sinistres de 10 années de survenance
(1998-2007) sur 10 ans de développement, six branches d'assureurs américains (formulaires
NAIC). Jeu de référence du provisionnement (Chain Ladder). Casualty Actuarial Society.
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
    magnitude,
    missing_values,
    rule,
    value_range,
)

SOURCE = (
    "Casualty Actuarial Society, Loss Reserving Data Pulled From NAIC Schedule P, "
    "compiled for the CAS by S&P Global Market Intelligence"
)
LICENCE = (
    "recherche personnelle non commerciale : consultation et stockage temporaire, ni reproduction "
    "ni diffusion, aucun entraînement d'IA générative (conditions de la CAS) ; source citée"
)
URL = "https://www.casact.org/sites/default/files/2026-03/"
# Branche → nom du fichier publié (celui des automobiles particuliers porte un suffixe)
LINE_FILES = {
    "commercial_auto": "comauto_pos_98-07.csv",
    "workers_compensation": "wkcomp_pos_98-07.csv",
    "medical_malpractice": "medmal_pos_98-07.csv",
    "product_liability": "prodliab_pos_98-07.csv",
    "other_liability": "othliab_pos_98-07.csv",
    "private_passenger_auto": "ppauto_pos98-07%20%281%29.csv",
}
ACCIDENT_YEARS = range(1998, 2008)
DEVELOPMENT_LAGS = range(1, 11)
# Unité vérifiée sur le plus gros assureur automobile (State Farm, environ 18 milliards de
# dollars de primes par an) : les montants sont en milliers de dollars
LARGEST_AUTO_PREMIUM_THOUSAND_USD = (1e7, 1e8)


def download(downloader: Downloader) -> None:
    for line, published in LINE_FILES.items():
        downloader.fetch(f"{line}.csv", URL + published, source=SOURCE, licence=LICENCE)


def prepare(raw: Path, today: date) -> list[Table]:
    frames = [pd.read_csv(raw / f"{line}.csv").assign(line=line) for line in LINE_FILES]
    triangles = pd.concat(frames, ignore_index=True)
    report = QualityReport(dataset="cas-schedule-p", rows=len(triangles))
    report.add(missing_values(triangles, list(triangles.columns)))
    report.add(duplicates(triangles, ["line", "GRCODE", "AccidentYear", "DevelopmentLag"]))
    report.add(allowed_values(triangles, "AccidentYear", ACCIDENT_YEARS))
    report.add(allowed_values(triangles, "DevelopmentLag", DEVELOPMENT_LAGS))
    report.add(
        rule(
            triangles,
            "année de développement = survenance + délai - 1",
            triangles["DevelopmentYear"]
            == triangles["AccidentYear"] + triangles["DevelopmentLag"] - 1,
        )
    )
    lags = triangles.groupby(["line", "GRCODE", "AccidentYear"])["DevelopmentLag"].transform("size")
    report.add(rule(triangles, "10 délais pour chaque survenance", lags == len(DEVELOPMENT_LAGS)))
    years = triangles.groupby(["line", "GRCODE"])["AccidentYear"].transform("nunique")
    # Assureurs entrés ou sortis pendant la période : quelques années de survenance manquent
    report.add(
        rule(
            triangles,
            "10 années de survenance par assureur",
            years == len(ACCIDENT_YEARS),
            severity=Severity.WARNING,
        )
    )
    # Recours et sauvetages : des montants négatifs existent dans les formulaires d'origine
    for column in ("IncurredLosses", "CumPaidLoss"):
        report.add(value_range(triangles, column, minimum=0, severity=Severity.WARNING))
    auto = triangles[triangles["line"] == "private_passenger_auto"]
    low, high = LARGEST_AUTO_PREMIUM_THOUSAND_USD
    report.add(
        magnitude(
            "unité : plus grosses primes automobiles d'une année, en milliers de USD",
            float(auto["EarnedPremDIR"].max()),
            minimum=low,
            maximum=high,
        )
    )
    return [Table("triangles", triangles, report)]


DATASET = Dataset("cas-schedule-p", "risk-lab/actuarial/cas-schedule-p", download, prepare)
