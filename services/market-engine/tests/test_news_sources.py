"""Lecture des flux RSS, sur des extraits des flux récupérés le 28/10/2026 et des cas piégés."""

from datetime import UTC, datetime
from pathlib import Path

import pytest

from app.domain.news import MAX_TITLE_LENGTH, clean_title, is_safe_link, secure_link
from app.services.news_sources import NewsFormatError, parse_rss

FIXTURES = Path(__file__).parent / "fixtures" / "news"


def rss(items: str) -> bytes:
    return f'<?xml version="1.0"?><rss version="2.0"><channel>{items}</channel></rss>'.encode()


def test_a_yahoo_finance_headline_gives_its_title_link_and_utc_date() -> None:
    items = parse_rss((FIXTURES / "yahoo-KO.xml").read_bytes())

    assert len(items) == 3
    first = items[0]
    assert first.title == "Coca-Cola CEO: 'We have the momentum' amid North America dip"
    assert first.link.startswith("https://finance.yahoo.com/video/coca-cola-ceo-we-have-the-mo")
    assert first.published_at == datetime(2026, 10, 27, 21, 4, 54, tzinfo=UTC)


def test_the_publisher_summary_is_never_read() -> None:
    items = parse_rss((FIXTURES / "yahoo-KO.xml").read_bytes())

    assert all("Résumé" not in item.title for item in items)


def test_a_central_bank_date_in_another_time_zone_becomes_utc() -> None:
    # BCE : « Tue, 27 Oct 2026 01:00:00 +0100 »
    items = parse_rss((FIXTURES / "ecb.xml").read_bytes())

    assert items[0].title == "October 2026 euro area bank lending survey"
    assert items[0].published_at == datetime(2026, 10, 27, 0, 0, tzinfo=UTC)


def test_the_swiss_national_bank_dates_its_news_with_the_rss_cb_standard() -> None:
    # Pas de pubDate : la date vient de cb:occurrenceDate
    items = parse_rss((FIXTURES / "snb.xml").read_bytes())

    assert items[0].published_at == datetime(2026, 10, 26, 9, 0, tzinfo=UTC)


def test_a_javascript_link_is_refused() -> None:
    items = parse_rss(
        rss(
            "<item><title>Piège</title><link>javascript:alert(1)</link>"
            "<pubDate>Tue, 27 Oct 2026 20:00:00 +0000</pubDate></item>"
            "<item><title>Vrai</title><link>https://example.org/a</link>"
            "<pubDate>Tue, 27 Oct 2026 20:00:00 +0000</pubDate></item>"
        )
    )

    assert [item.title for item in items] == ["Vrai"]


@pytest.mark.parametrize(
    "date_element",
    ["", "<pubDate>pas une date</pubDate>", "<dc:date>2026-10-27T20:00:00</dc:date>"],
    ids=["sans date", "date illisible", "sans fuseau"],
)
def test_an_item_without_a_reliable_date_is_left_aside(date_element: str) -> None:
    document = (
        '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><item>'
        f"<title>Titre</title><link>https://example.org/a</link>{date_element}"
        "</item></channel></rss>"
    ).encode()

    assert parse_rss(document) == []


def test_an_entity_bomb_is_refused() -> None:
    # « Billion laughs » : quelques lignes qui se déploient en milliards de caractères
    document = b"""<?xml version="1.0"?>
<!DOCTYPE rss [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]>
<rss version="2.0"><channel><item><title>&b;</title></item></channel></rss>"""

    with pytest.raises(NewsFormatError, match="illisible"):
        parse_rss(document)


def test_an_external_entity_is_refused() -> None:
    document = b"""<?xml version="1.0"?>
<!DOCTYPE rss [<!ENTITY secret SYSTEM "file:///etc/passwd">]>
<rss version="2.0"><channel><item><title>&secret;</title></item></channel></rss>"""

    with pytest.raises(NewsFormatError):
        parse_rss(document)


def test_another_format_is_refused() -> None:
    with pytest.raises(NewsFormatError, match="format non pris en charge"):
        parse_rss(b'<feed xmlns="http://www.w3.org/2005/Atom"></feed>')


def test_a_broken_document_is_refused() -> None:
    with pytest.raises(NewsFormatError, match="illisible"):
        parse_rss(b"<rss><channel><item>")


class TestTitles:
    def test_entities_and_spaces_are_cleaned(self) -> None:
        assert clean_title("  Fed &amp; ECB\n  hold   rates ") == "Fed & ECB hold rates"

    @pytest.mark.parametrize(
        ("published", "expected"),
        [
            ("2026-11-05 - Martin Schlegel: Monetary policy", "Martin Schlegel: Monetary policy"),
            ("WP - 2026-11-04 - Simon Beyeler: Inflation", "WP - Simon Beyeler: Inflation"),
            ("2026-10-30 - Press release - Interim results", "Press release - Interim results"),
        ],
    )
    def test_the_date_written_in_a_title_is_removed(self, published: str, expected: str) -> None:
        """La Banque nationale suisse date ses titres : la date est déjà celle de l'article."""
        assert clean_title(published) == expected

    def test_a_date_inside_a_sentence_stays(self) -> None:
        title = "Rates held until 2026-11-05, the bank says"

        assert clean_title(title) == title

    def test_a_very_long_title_is_cut(self) -> None:
        title = clean_title("a" * 500)

        assert len(title) == MAX_TITLE_LENGTH
        assert title.endswith("…")


@pytest.mark.parametrize(
    ("link", "is_safe"),
    [
        ("https://www.ecb.europa.eu/press/pr.html", True),
        ("http://www.boj.or.jp/en/index.htm", True),
        ("javascript:alert(1)", False),
        ("data:text/html,<script>", False),
        ("//example.org/sans-protocole", False),
        ("https://", False),
        ("", False),
    ],
)
def test_only_web_links_are_kept(link: str, is_safe: bool) -> None:
    assert is_safe_link(link) is is_safe


@pytest.mark.parametrize(
    ("link", "secured"),
    [
        ("http://www.boj.or.jp/en/about/rel.htm", "https://www.boj.or.jp/en/about/rel.htm"),
        ("HTTP://example.org/a?b=1#c", "https://example.org/a?b=1#c"),
        ("https://example.org/a", "https://example.org/a"),
    ],
)
def test_an_article_link_is_kept_in_https(link: str, secured: str) -> None:
    assert secure_link(link) == secured


def test_an_rss_1_feed_gives_its_titles_links_and_dublin_core_dates() -> None:
    # Format de la Banque des règlements internationaux et de la Banque du Canada (RDF)
    items = parse_rss((FIXTURES / "bis-speeches.rdf").read_bytes())

    assert [(item.title, item.published_at) for item in items] == [
        (
            "Exemple inventé : the outlook for the euro and the Swiss franc",
            datetime(2026, 10, 27, tzinfo=UTC),
        ),
        (
            "Exemple inventé : payment systems and financial stability",
            datetime(2026, 10, 26, tzinfo=UTC),
        ),
    ]
    assert items[0].link == "https://www.bis.org/review/exemple-1.htm"
