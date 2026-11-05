"""Les modèles de sentiment (IA-SNT-01, ADR-028 D5, D10).

- Anglais : FinBERT (ProsusAI), poids sous CC BY-NC-SA 4.0, révision figée.
- Français : TF-IDF et régression logistique, appris sur Financial PhraseBank traduit
  automatiquement (ADR-020 D7) : un jeu étiqueté comme tel, jamais mélangé au jeu original.
"""

from dataclasses import dataclass
from pathlib import Path
from typing import Protocol

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedKFold
from sklearn.pipeline import Pipeline, make_pipeline

from app.domain.sentiment import NEGATIVE, NEUTRAL, POSITIVE, SentimentScores

FINBERT_MODEL = "ProsusAI/finbert"
FINBERT_REVISION = "0bc2ac10dda6929bcb1f77ccc43c7ec5c424f031"
BATCH_SIZE = 32
MAX_TOKENS = 128
FOLDS = 5
# FinBERT se mesure sur un échantillon : il sert aussi à l'analyse, et il a appris sur ce jeu
ENGLISH_SAMPLE = 500
PHRASEBANK_FILE = Path(__file__).resolve().parents[1] / "data" / "financial-phrasebank-fr.csv.gz"


class SentimentClassifier(Protocol):
    def probabilities(self, texts: list[str]) -> list[SentimentScores]: ...


@dataclass(frozen=True)
class LanguageScores:
    """Mesures d'un modèle sur une langue, face à la classe majoritaire."""

    language: str
    model: str
    accuracy: float
    macro_f1: float
    baseline_accuracy: float
    sentences: int
    note: str


def _french_pipeline(seed: int) -> Pipeline:
    return make_pipeline(
        TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True),
        LogisticRegression(max_iter=1000, class_weight="balanced", C=4.0, random_state=seed),
    )


def _scores_of(row: dict[str, float]) -> SentimentScores:
    return SentimentScores(row[POSITIVE], row[NEUTRAL], row[NEGATIVE])


class FrenchClassifier:
    """Appris en quelques secondes sur le jeu traduit : rien à stocker entre deux analyses."""

    code = "TFIDF_LOGISTIC_FR"

    def __init__(self, table: pd.DataFrame, seed: int) -> None:
        self.pipeline = _french_pipeline(seed).fit(table["sentence_fr"], table["label"])

    def probabilities(self, texts: list[str]) -> list[SentimentScores]:
        if not texts:
            return []
        classes = [str(label) for label in self.pipeline.classes_]
        rows = self.pipeline.predict_proba(texts)
        return [
            _scores_of({label: float(value) for label, value in zip(classes, row, strict=True)})
            for row in rows
        ]


class FinbertClassifier:
    """Chargé au premier usage : les poids (440 Mo) ne sont lus que par le worker."""

    code = "FINBERT"

    def __init__(self) -> None:
        self._model: tuple[object, object] | None = None

    def _loaded(self) -> tuple[object, object]:
        if self._model is None:
            from transformers import (
                AutoModelForSequenceClassification,
                AutoTokenizer,
            )

            tokenizer = AutoTokenizer.from_pretrained(FINBERT_MODEL, revision=FINBERT_REVISION)
            model = AutoModelForSequenceClassification.from_pretrained(
                FINBERT_MODEL, revision=FINBERT_REVISION
            )
            model.eval()
            self._model = (tokenizer, model)
        return self._model

    def probabilities(self, texts: list[str]) -> list[SentimentScores]:
        import torch

        tokenizer, model = self._loaded()
        results: list[SentimentScores] = []
        for start in range(0, len(texts), BATCH_SIZE):
            batch = tokenizer(  # type: ignore[operator]
                texts[start : start + BATCH_SIZE],
                return_tensors="pt",
                padding=True,
                truncation=True,
                max_length=MAX_TOKENS,
            )
            with torch.no_grad():
                logits = model(**batch).logits  # type: ignore[operator]
            labels = model.config.id2label  # type: ignore[attr-defined]
            for row in torch.softmax(logits, dim=1).tolist():
                results.append(
                    _scores_of({labels[index]: value for index, value in enumerate(row)})
                )
        return results


def read_phrasebank(path: Path = PHRASEBANK_FILE) -> pd.DataFrame:
    return pd.read_csv(path)


def evaluate_french(table: pd.DataFrame, seed: int) -> LanguageScores:
    """Validation croisée stratifiée : des phrases indépendantes, pas une série temporelle."""
    labels = table["label"].to_numpy()
    accuracies, macro_f1, baselines = [], [], []
    folds = StratifiedKFold(FOLDS, shuffle=True, random_state=seed)
    for train, test in folds.split(table, labels):
        pipeline = _french_pipeline(seed).fit(table["sentence_fr"].iloc[train], labels[train])
        predicted = pipeline.predict(table["sentence_fr"].iloc[test])
        accuracies.append(accuracy_score(labels[test], predicted))
        macro_f1.append(f1_score(labels[test], predicted, average="macro"))
        majority = pd.Series(labels[train]).mode()[0]
        baselines.append(accuracy_score(labels[test], [majority] * len(test)))
    return LanguageScores(
        language="fr",
        model=FrenchClassifier.code,
        accuracy=float(np.mean(accuracies)),
        macro_f1=float(np.mean(macro_f1)),
        baseline_accuracy=float(np.mean(baselines)),
        sentences=len(table),
        note="Jeu traduit automatiquement de l'anglais ; validation croisée à 5 plis.",
    )


def evaluate_english(
    table: pd.DataFrame, classifier: SentimentClassifier, seed: int
) -> LanguageScores:
    """Mesure indicative : FinBERT a lui-même appris sur ce jeu, et l'écran le dit."""
    sample = table.sample(min(ENGLISH_SAMPLE, len(table)), random_state=seed)
    predicted = [
        scores.label for scores in classifier.probabilities(sample["sentence"].astype(str).tolist())
    ]
    labels = sample["label"].to_numpy()
    majority = table["label"].mode()[0]
    return LanguageScores(
        language="en",
        model=FinbertClassifier.code,
        accuracy=float(accuracy_score(labels, predicted)),
        macro_f1=float(f1_score(labels, predicted, average="macro")),
        baseline_accuracy=float(accuracy_score(labels, [majority] * len(labels))),
        sentences=len(sample),
        note="Mesure optimiste : FinBERT a appris sur ce même jeu (Financial PhraseBank).",
    )
