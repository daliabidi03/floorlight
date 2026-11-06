"""SHAP sur les mots d'un titre, LIME en contrôle (XAI-00, ADR-028 D15).

Le modèle ne reçoit que du texte : chaque variable de SHAP dit si un mot reste dans le titre. Sous
256 combinaisons, toutes sont lues et le résultat est exact ; au-delà, elles sont échantillonnées.
"""

import numpy as np
import numpy.typing as npt
import shap
from lime.lime_text import LimeTextExplainer

from app.domain.title_explanation import TitleExplanation, WordEffect, bare_word
from app.ml.sentiment_models import SentimentClassifier

FloatArray = npt.NDArray[np.float64]

MAX_COMBINATIONS = 256
LIME_TEXTS = 128
POSITIVE_CLASS = 1


def _scores(classifier: SentimentClassifier, texts: list[str]) -> FloatArray:
    return np.asarray([item.score for item in classifier.probabilities(texts)], dtype=np.float64)


def _lime_weights(
    classifier: SentimentClassifier, title: str, words: list[str], seed: int
) -> dict[int, float]:
    """LIME pour un classifieur à deux classes : son « positif » suit le score, de -1 à 1."""

    def probabilities(texts: list[str]) -> FloatArray:
        positive = (_scores(classifier, texts) + 1) / 2
        return np.column_stack([1 - positive, positive])

    explanation = LimeTextExplainer(random_state=seed).explain_instance(
        title,
        probabilities,
        labels=(POSITIVE_CLASS,),
        num_features=len(words),
        num_samples=LIME_TEXTS,
    )
    positions = {bare_word(word): position for position, word in reversed(list(enumerate(words)))}
    return {
        positions[bare_word(word)]: float(weight)
        for word, weight in explanation.as_list(label=POSITIVE_CLASS)
        if bare_word(word) in positions
    }


def explain_title(classifier: SentimentClassifier, title: str, seed: int) -> TitleExplanation:
    words = title.split()

    def score_with(masks: FloatArray) -> FloatArray:
        texts = [
            " ".join(word for word, kept in zip(words, mask, strict=True) if kept) for mask in masks
        ]
        return _scores(classifier, texts)

    kernel = shap.KernelExplainer(score_with, np.zeros((1, len(words))), seed=seed)
    values = np.asarray(
        kernel.shap_values(np.ones((1, len(words))), nsamples=MAX_COMBINATIONS, silent=True),
        dtype=np.float64,
    )[0]
    base_score = float(np.asarray(kernel.expected_value).ravel()[0])
    return TitleExplanation(
        base_score=base_score,
        score=base_score + float(values.sum()),
        words=[
            WordEffect(position, word, float(values[position]))
            for position, word in enumerate(words)
        ],
        lime_weights=_lime_weights(classifier, title, words, seed),
    )
