"""L'explication d'un titre en français simple (XAI-00, ADR-028 D15)."""

from app.domain.title_explanation import WordEffect, bare_word, title_sentence


def test_a_word_is_compared_without_its_punctuation_or_capitals() -> None:
    assert bare_word("\u00abProfits,") == "profits"


def test_the_sentence_names_the_word_on_each_side() -> None:
    words = [
        WordEffect(0, "Profits", 0.4),
        WordEffect(1, "fall,", -0.6),
        WordEffect(2, "today", 0.0),
    ]

    assert title_sentence(words) == (
        "« profits » tire le score vers le positif ; « fall » le tire vers le négatif."
    )


def test_a_title_pushed_on_one_side_names_only_that_side() -> None:
    assert title_sentence([WordEffect(0, "profits", 0.4), WordEffect(1, "today", 0.0)]) == (
        "« profits » tire le score vers le positif."
    )


def test_a_title_without_a_strong_word_says_so() -> None:
    assert title_sentence([WordEffect(0, "today", 0.001)]) == (
        "Aucun mot ne se détache : le titre reste neutre pour le modèle."
    )
