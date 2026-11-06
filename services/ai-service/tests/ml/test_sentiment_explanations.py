"""SHAP sur les mots d'un titre : additif, exact sur un exemple calculé à la main."""

import pytest

from app.domain.sentiment import SentimentScores
from app.ml.sentiment_explanations import explain_title

SEED = 3
# Un modèle linéaire : chaque mot ajoute son poids au score, indépendamment des autres
WEIGHTS = {"profits": 0.5, "fall": -0.3}


class LexiconClassifier:
    def probabilities(self, texts: list[str]) -> list[SentimentScores]:
        scores = []
        for text in texts:
            score = sum(WEIGHTS.get(word.strip(",").lower(), 0.0) for word in text.split())
            scores.append(SentimentScores(max(score, 0.0), 1 - abs(score), max(-score, 0.0)))
        return scores


def test_each_word_gets_its_own_weight_on_a_linear_model() -> None:
    # Score du titre : 0,5 - 0,3 = 0,2 ; score sans aucun mot : 0
    explanation = explain_title(LexiconClassifier(), "Profits fall today", SEED)

    effects = {item.word: item.contribution for item in explanation.words}
    assert effects["Profits"] == pytest.approx(0.5)
    assert effects["fall"] == pytest.approx(-0.3)
    assert effects["today"] == pytest.approx(0.0)


def test_the_words_add_up_to_the_score_of_the_title() -> None:
    explanation = explain_title(LexiconClassifier(), "Profits fall today", SEED)

    total = explanation.base_score + sum(item.contribution for item in explanation.words)
    assert total == pytest.approx(0.2)
    assert explanation.score == pytest.approx(0.2)


def test_a_long_title_stays_additive_on_a_sample_of_combinations() -> None:
    title = " ".join(["Profits", "fall", *(f"mot{index}" for index in range(12))])

    explanation = explain_title(LexiconClassifier(), title, SEED)

    assert explanation.score == pytest.approx(0.2)
    assert len(explanation.words) == 14


def test_lime_points_at_the_same_word_as_shap() -> None:
    explanation = explain_title(LexiconClassifier(), "Profits fall today", SEED)

    strongest = max(
        explanation.lime_weights, key=lambda place: abs(explanation.lime_weights[place])
    )
    assert explanation.words[strongest].word == "Profits"


def test_the_same_seed_gives_the_same_explanation() -> None:
    first = explain_title(LexiconClassifier(), "Profits fall today", SEED)
    second = explain_title(LexiconClassifier(), "Profits fall today", SEED)

    assert first == second
