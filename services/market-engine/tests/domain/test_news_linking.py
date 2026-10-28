"""Relier un titre aux instruments qu'il cite (ADR-011) : mots entiers, anglais et français."""

import pytest

from app.domain.news import NewsKeyword, instruments_cited

KEYWORDS = [
    NewsKeyword("GC", "gold", False),
    NewsKeyword("GC", "l'or", False),
    NewsKeyword("AAPL", "Apple", True),
    NewsKeyword("NESN", "Nestlé", False),
    NewsKeyword("SPX", "S&P 500", False),
    NewsKeyword("USDTND", "dinar", False),
    NewsKeyword("EURTND", "dinar", False),
    NewsKeyword("BZ", "Brent", True),
]


@pytest.mark.parametrize(
    ("title", "expected"),
    [
        ("Gold hits a record as the dollar slips", ("GC",)),
        # Un mot entier : « Goldman » n'est pas de l'or
        ("Goldman Sachs raises its targets", ()),
        # Apostrophe typographique ou droite
        ("Le cours de l\u2019or grimpe", ("GC",)),
        ("Le cours de l'or grimpe", ("GC",)),
        # Sensible à la casse : la pomme n'est pas la société
        ("An apple a day", ()),
        ("Apple earnings beat forecasts", ("AAPL",)),
        ("NESTLÉ cuts jobs", ("NESN",)),
        ("S&P 500 closes higher", ("SPX",)),
        # Un mot peut désigner plusieurs instruments
        ("Le dinar se stabilise", ("EURTND", "USDTND")),
        ("brent crude", ()),
        ("Brent and gold rise together", ("BZ", "GC")),
    ],
)
def test_a_title_cites_the_instruments_whose_words_it_contains(
    title: str, expected: tuple[str, ...]
) -> None:
    assert instruments_cited(title, KEYWORDS) == expected
