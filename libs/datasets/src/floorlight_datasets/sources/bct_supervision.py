"""Rapports annuels de supervision bancaire de la Banque centrale de Tunisie (PDF, 2011 et après) :
indicateurs du secteur, banques conventionnelles et islamiques. Les tableaux seront relevés en
Phase 8, page citée. Conditions de la BCT : usage personnel, source citée ; gardés sur le poste,
jamais redistribués (ADR-020).
"""

import logging
from datetime import date
from pathlib import Path

import httpx2
import pandas as pd

from floorlight_datasets.dataset import Dataset, Table
from floorlight_datasets.download import Downloader
from floorlight_datasets.quality import QualityReport, rule

_logger = logging.getLogger(__name__)

SOURCE = "Banque centrale de Tunisie, Rapport annuel sur la supervision bancaire"
LICENCE = "usage personnel, source citée (conditions du site de la BCT) ; jamais redistribué"
URL = "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_{year}.pdf"
FIRST_YEAR = 2011
NOT_FOUND = 404
PDF_SIGNATURE = b"%PDF-"
# Un rapport complet pèse plusieurs Mo ; une page d'erreur, quelques Ko
SMALLEST_REPORT_BYTES = 500_000


def download(downloader: Downloader) -> None:
    """Le rapport d'une année paraît l'année suivante : le dernier peut manquer encore."""
    last_year = downloader.now().year - 1
    for year in range(FIRST_YEAR, last_year + 1):
        try:
            downloader.fetch(
                report_name(year), URL.format(year=year), source=SOURCE, licence=LICENCE
            )
        except httpx2.HTTPStatusError as error:
            if error.response.status_code != NOT_FOUND or year != last_year:
                raise
            _logger.info("rapport %d pas encore publié", year)


def report_name(year: int) -> str:
    return f"rapport-supervision-{year}.pdf"


def prepare(raw: Path, today: date) -> list[Table]:
    rows = [
        (int(path.stem.rsplit("-", 1)[1]), path.name, path.stat().st_size, path.read_bytes()[:5])
        for path in sorted(raw.glob("rapport-supervision-*.pdf"))
    ]
    frame = pd.DataFrame(rows, columns=["year", "file", "bytes", "signature"])
    report = QualityReport(dataset="bct-supervision", rows=len(frame))
    report.add(rule(frame, "fichier PDF", frame["signature"] == PDF_SIGNATURE))
    report.add(rule(frame, "taille d'un rapport complet", frame["bytes"] >= SMALLEST_REPORT_BYTES))
    expected_years = range(FIRST_YEAR, FIRST_YEAR + len(frame))
    report.add(
        rule(frame, "années consécutives depuis 2011", frame["year"] == list(expected_years))
    )
    return [Table("reports", frame.drop(columns="signature"), report)]


DATASET = Dataset("bct-supervision", "risk-lab/banking/bct-supervision", download, prepare)
