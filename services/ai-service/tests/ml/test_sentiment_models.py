"""Classifieur français et mesures par langue (ADR-028 D10) : jamais de jeu mélangé en silence."""

import pandas as pd
import pytest

from app.domain.sentiment import SentimentScores
from app.ml.sentiment_models import (
    FrenchClassifier,
    evaluate_english,
    evaluate_french,
    read_phrasebank,
)

SEED = 42


@pytest.fixture(scope="module")
def phrasebank() -> pd.DataFrame:
    return read_phrasebank()


def test_the_translated_set_keeps_the_original_labels(phrasebank: pd.DataFrame) -> None:
    assert len(phrasebank) == 4836
    assert set(phrasebank["label"]) == {"positive", "neutral", "negative"}
    assert phrasebank["sentence_fr"].notna().all()


def test_the_french_model_beats_the_majority_class_and_says_how_it_learned(
    phrasebank: pd.DataFrame,
) -> None:
    scores = evaluate_french(phrasebank, SEED)

    assert scores.accuracy > scores.baseline_accuracy + 0.1
    assert scores.language == "fr"
    assert "traduit automatiquement" in scores.note


def test_french_titles_read_as_their_meaning(phrasebank: pd.DataFrame) -> None:
    classifier = FrenchClassifier(phrasebank, SEED)

    rise, fall = classifier.probabilities(
        [
            "Le bénéfice a augmenté fortement par rapport à l'année dernière",
            "La perte d'exploitation s'est aggravée et le chiffre d'affaires a baissé",
        ]
    )

    assert rise.score > fall.score
    assert rise.positive + rise.neutral + rise.negative == pytest.approx(1.0)
    assert classifier.probabilities([]) == []


class AlwaysNeutral:
    def probabilities(self, texts: list[str]) -> list[SentimentScores]:
        return [SentimentScores(0.1, 0.8, 0.1) for _ in texts]


def test_the_english_measure_says_it_is_optimistic(phrasebank: pd.DataFrame) -> None:
    scores = evaluate_english(phrasebank, AlwaysNeutral(), SEED)

    assert scores.accuracy == pytest.approx(scores.baseline_accuracy)
    assert scores.sentences == 500
    assert "optimiste" in scores.note
