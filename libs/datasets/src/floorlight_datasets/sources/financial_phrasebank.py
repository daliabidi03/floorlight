"""Financial PhraseBank v1.0 : 4 840 phrases d'actualité financière annotées (positif, neutre,
négatif) par 16 annotateurs (Malo et al., 2013). Licence CC BY-NC-SA 3.0 : usage pédagogique
non commercial, attribution, partage dans les mêmes conditions.
"""

import zipfile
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
)

SOURCE = (
    "Malo, Sinha, Takala, Korhonen, Wallenius (2013), Good debt or bad debt, JASIST ; "
    "copie de Hugging Face (takala/financial_phrasebank)"
)
LICENCE = "CC BY-NC-SA 3.0"
# Révision figée du dépôt : l'empreinte du fichier est connue d'avance
URL = (
    "https://huggingface.co/datasets/takala/financial_phrasebank/resolve/"
    "8d3fe0c36d5feec6b3cc5e455b0fcb4820fb9964/data/FinancialPhraseBank-v1.0.zip"
)
SHA256 = "0e1a06c4900fdae46091d031068601e3773ba067c7cecb5b0da1dcba5ce989a6"
RAW_FILE = "FinancialPhraseBank-v1.0.zip"
# Fichiers emboîtés : une phrase d'accord unanime est aussi dans les trois autres
AGREEMENT_FILES = {
    1.0: "FinancialPhraseBank-v1.0/Sentences_AllAgree.txt",
    0.75: "FinancialPhraseBank-v1.0/Sentences_75Agree.txt",
    0.66: "FinancialPhraseBank-v1.0/Sentences_66Agree.txt",
    0.5: "FinancialPhraseBank-v1.0/Sentences_50Agree.txt",
}
# Les fichiers de phrases sont en Latin-1 (le README, lui, est en UTF-8)
ENCODING = "latin-1"
LABELS = ("positive", "neutral", "negative")
ANNOUNCED_SENTENCES = 4840


def download(downloader: Downloader) -> None:
    downloader.fetch(RAW_FILE, URL, source=SOURCE, licence=LICENCE, expected_sha256=SHA256)


def prepare(raw: Path, today: date) -> list[Table]:
    annotations = _annotations(raw / RAW_FILE)
    report = QualityReport(dataset="financial-phrasebank", rows=len(annotations))
    report.add(missing_values(annotations, ["sentence", "label"]))
    report.add(allowed_values(annotations, "label", LABELS))
    widest = annotations[annotations["agreement"] == min(AGREEMENT_FILES)]
    # Écarts de la source, gardés hors de la table : phrases répétées, étiquettes contradictoires
    report.add(
        duplicates(
            widest, ["sentence"], severity=Severity.WARNING, name="phrases répétées dans la source"
        )
    )
    labels_per_sentence = annotations.groupby("sentence")["label"].transform("nunique")
    report.add(
        rule(
            annotations,
            "une seule étiquette par phrase",
            labels_per_sentence == 1,
            severity=Severity.WARNING,
        )
    )
    sentences = _strongest_agreement(annotations[labels_per_sentence == 1])
    report.add(duplicates(sentences, ["sentence"]))
    report.add(row_count(sentences, expected=ANNOUNCED_SENTENCES, tolerance=10))
    report.rows = len(sentences)
    return [Table("sentences", sentences, report)]


def _annotations(archive: Path) -> pd.DataFrame:
    """Une ligne par phrase et par fichier ; la phrase est avant le dernier « @ »."""
    rows: list[tuple[str, str, float]] = []
    with zipfile.ZipFile(archive) as content:
        for agreement, member in AGREEMENT_FILES.items():
            for line in content.read(member).decode(ENCODING).splitlines():
                sentence, _, label = line.rpartition("@")
                rows.append((sentence.strip(), label.strip(), agreement))
    return pd.DataFrame(rows, columns=["sentence", "label", "agreement"])


def _strongest_agreement(annotations: pd.DataFrame) -> pd.DataFrame:
    """Chaque phrase une fois, avec le plus fort accord des annotateurs qu'elle a obtenu."""
    strongest = annotations.groupby(["sentence", "label"], as_index=False).agg(
        agreement=("agreement", "max")
    )
    return strongest.sort_values("sentence").reset_index(drop=True)


DATASET = Dataset("financial-phrasebank", "ai/sentiment/financial-phrasebank", download, prepare)
