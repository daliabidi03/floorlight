"""Score d'un titre (F-AI-11) et thèmes en hausse (F-AI-12) : calculs à la main."""

from datetime import date

import pytest

from app.domain import sentiment
from app.domain.sentiment import (
    DailySentiment,
    SentimentScores,
    rising_themes,
    rolling_scores,
    sentiment_before,
    title_words,
)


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


def day_of(number: int, score: float, articles: int) -> DailySentiment:
    return DailySentiment(date(2026, 10, number), score, articles, 0, 0, 0)


def test_the_rolling_score_is_weighted_by_titles_over_seven_calendar_days() -> None:
    days = [day_of(1, 1.0, 1), day_of(2, -1.0, 3), day_of(8, 0.5, 2)]

    # Le 2 : (1 - 3) / 4. Le 8 : le 1er sort de la fenêtre, (-3 + 1) / 5
    assert rolling_scores(days) == pytest.approx([1.0, -0.5, -0.4])


def test_the_rolling_score_stays_between_minus_one_and_one() -> None:
    days = [day_of(1, 1.0, 3), day_of(2, 1.0, 7), day_of(3, 1.0, 11)]

    assert max(rolling_scores(days)) <= 1.0


def test_no_day_gives_no_rolling_score() -> None:
    assert rolling_scores([]) == []


def test_a_session_reads_the_seven_days_before_it() -> None:
    days = [day_of(1, 0.9, 5), day_of(2, 1.0, 1), day_of(8, -0.5, 3), day_of(9, 0.7, 2)]

    # Séance du 9 : le 1er est trop vieux, le 9 exclu ; restent (1 - 1,5) / 4
    assert sentiment_before(days, date(2026, 10, 9)) == pytest.approx(-0.125)


def test_a_title_of_the_session_day_or_later_changes_nothing() -> None:
    past = [day_of(5, 0.4, 2)]
    future = [day_of(9, -1.0, 50), day_of(12, -1.0, 50)]

    session = date(2026, 10, 9)
    assert sentiment_before(past + future, session) == sentiment_before(past, session)


def test_a_session_without_title_is_neutral() -> None:
    assert sentiment_before([], date(2026, 10, 9)) == 0.0
    assert sentiment_before([day_of(1, 0.9, 5)], date(2026, 10, 9)) == 0.0
