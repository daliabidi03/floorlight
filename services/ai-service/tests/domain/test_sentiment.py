"""Score d'un titre (F-AI-11) et thèmes en hausse (F-AI-12) : calculs à la main."""

import pytest

from app.domain import sentiment
from app.domain.sentiment import SentimentScores, rising_themes, title_words


def test_a_score_is_positive_minus_negative() -> None:
    scores = SentimentScores(positive=0.7, neutral=0.2, negative=0.1)

    assert scores.score == pytest.approx(0.6)
    assert scores.label == "positive"


def test_the_label_is_the_most_likely_one() -> None:
    assert SentimentScores(0.2, 0.5, 0.3).label == "neutral"
    assert SentimentScores(0.1, 0.2, 0.7).label == "negative"


def test_title_words_drop_case_accents_stop_words_and_short_words() -> None:
    assert title_words("La BCE relève ses taux d'intérêt après l'inflation") == {
        "releve",
        "taux",
        "interet",
        "inflation",
    }


def test_a_word_counts_once_per_title() -> None:
    recent = [("Inflation inflation inflation", 0.0)] * 3

    themes = rising_themes(recent, ["Autre sujet"])

    assert themes[0].recent_articles == 3


def test_a_rising_word_matches_a_hand_computed_lift() -> None:
    # Récent : 4 titres sur 10 ; passé : 1 sur 40. Lissé : (5/10) / (2/40) = 10
    recent = [("Inflation monte", 0.5)] * 4 + [("Sujet divers", 0.0)] * 6
    previous = ["Inflation stable"] + ["Sujet divers"] * 39

    themes = rising_themes(recent, previous)

    inflation = next(theme for theme in themes if theme.word == "inflation")
    assert inflation.lift == pytest.approx(10.0)
    assert inflation.previous_articles == 1
    assert inflation.mean_score == pytest.approx(0.5)


def test_a_word_seen_twice_is_not_a_trend() -> None:
    assert rising_themes([("Inflation", 0.0)] * 2, ["Autre"]) == []


def test_themes_are_ordered_and_limited() -> None:
    recent = [("Pétrole grève", 0.0)] * 5 + [("Banque fusion", 0.0)] * 3
    previous = ["Banque fusion"] * 10

    themes = rising_themes(recent, previous, limit=2)

    assert [theme.word for theme in themes] == ["greve", "petrole"]


def test_each_title_is_split_only_once(monkeypatch: pytest.MonkeyPatch) -> None:
    # Découper un titre par mot candidat dépassait les 10 s du gateway sur 900 titres réels
    calls: list[str] = []
    real_title_words = sentiment.title_words

    def counted(title: str) -> set[str]:
        calls.append(title)
        return real_title_words(title)

    monkeypatch.setattr(sentiment, "title_words", counted)
    recent = [(f"inflation banque taux pétrole dollar {index}", 0.1) for index in range(50)]
    previous = ["inflation recule"] * 20

    assert sentiment.rising_themes(recent, previous)
    assert len(calls) == len(recent) + len(previous)
