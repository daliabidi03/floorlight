"""Recherche dans les titres et période des actualités (refonte 2, ADR-022 D10)."""

from datetime import timedelta

import pytest

from app.domain.news import (
    NEWS_PERIOD_LENGTHS,
    TITLE_ACCENTED,
    TITLE_PLAIN,
    NewsPeriod,
    title_pattern,
)


def test_the_searched_text_loses_its_case_its_accents_and_its_extra_spaces() -> None:
    assert title_pattern("  Banque   CENTRALE  européenne ") == "%banque centrale europeenne%"
    assert title_pattern("Côte d'Ivoire") == "%cote d'ivoire%"


@pytest.mark.parametrize(
    ("searched", "pattern"),
    [("0,4 %", "%0,4 \\%%"), ("taux_directeur", "%taux\\_directeur%"), ("a\\b", "%a\\\\b%")],
)
def test_the_special_characters_of_like_are_searched_as_they_are(
    searched: str, pattern: str
) -> None:
    assert title_pattern(searched) == pattern


@pytest.mark.parametrize("searched", ["", "   "])
def test_an_empty_search_restricts_nothing(searched: str) -> None:
    assert title_pattern(searched) is None


def test_the_accent_table_maps_each_letter_to_one_plain_letter() -> None:
    # `translate` de PostgreSQL et de Python : une lettre pour une lettre
    assert len(TITLE_ACCENTED) == len(TITLE_PLAIN)
    assert TITLE_PLAIN.isascii()


def test_the_periods_are_rolling_windows() -> None:
    assert {
        NewsPeriod.DAY: timedelta(hours=24),
        NewsPeriod.WEEK: timedelta(days=7),
        NewsPeriod.MONTH: timedelta(days=30),
    } == NEWS_PERIOD_LENGTHS
