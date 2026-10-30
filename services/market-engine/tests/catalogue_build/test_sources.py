"""Sources du catalogue : réponses de Wikipédia, Wikidata et de la BCE ; disque et politesse."""

from pathlib import Path
from typing import Any

import httpx2
import pytest

from app.services.catalogue_build.sources import (
    ENGLISH_ITEM,
    PoliteFetcher,
    SourceUnavailableError,
    facts_of_entity,
    items_of_titles,
    last_ecb_observation,
    official_website,
)


def website_claim(url: str, rank: str = "normal", language: str | None = None) -> dict[str, Any]:
    claim: dict[str, Any] = {
        "rank": rank,
        "mainsnak": {"snaktype": "value", "datavalue": {"value": url}},
    }
    if language is not None:
        claim["qualifiers"] = {"P407": [{"datavalue": {"value": {"id": language}}}]}
    return claim


def test_items_follow_normalized_titles_and_redirects() -> None:
    document = {
        "query": {
            "normalized": [{"from": "Axa", "to": "AXA"}],
            "redirects": [{"from": "AXA", "to": "AXA SA"}],
            "pages": [
                {"title": "AXA SA", "pageprops": {"wikibase_item": "Q160054"}},
                {"title": "3M", "pageprops": {"wikibase_item": "Q159433"}},
                {"title": "Sans élément"},
            ],
        }
    }

    assert items_of_titles(document, ["Axa", "3M", "Sans élément"]) == {
        "Axa": "Q160054",
        "3M": "Q159433",
    }


def test_the_main_website_wins_over_country_sites() -> None:
    entity = {
        "claims": {
            "P856": [
                website_claim("https://apple.com/fr/", language="Q150"),
                website_claim("https://apple.com/"),
                website_claim("https://www.apple.com/ae-ar/"),
            ]
        }
    }
    assert official_website(entity) == "https://apple.com/"

    preferred = {
        "claims": {
            "P856": [
                website_claim("https://a.example/"),
                website_claim(
                    "https://investors.example.com/", rank="preferred", language=ENGLISH_ITEM
                ),
            ]
        }
    }
    assert official_website(preferred) == "https://investors.example.com/"
    assert official_website({"claims": {}}) is None


def test_facts_skip_deprecated_values_and_read_labels() -> None:
    entity = {
        "labels": {"en": {"value": "Toyota"}},
        "claims": {
            "P946": [
                {
                    "rank": "deprecated",
                    "mainsnak": {"snaktype": "value", "datavalue": {"value": "OLD"}},
                },
                {
                    "rank": "normal",
                    "mainsnak": {"snaktype": "value", "datavalue": {"value": "JP3633400001"}},
                },
            ],
            "P1278": [{"rank": "normal", "mainsnak": {"snaktype": "novalue"}}],
        },
    }

    facts = facts_of_entity("Q53268", entity)

    assert facts.isin == "JP3633400001"
    assert facts.lei is None
    assert (facts.label_en, facts.label_fr) == ("Toyota", None)


def test_last_ecb_observation_reads_the_period_and_the_value() -> None:
    document = {
        "dataSets": [{"series": {"0:0:0": {"observations": {"0": [4.44, 0, 0]}}}}],
        "structure": {"dimensions": {"observation": [{"values": [{"id": "2026-09"}]}]}},
    }

    assert last_ecb_observation(document) == ("2026-09", 4.44)
    assert last_ecb_observation({**document, "dataSets": [{"series": {}}]}) is None


class FakeClock:
    def __init__(self) -> None:
        self.now = 100.0
        self.pauses: list[float] = []

    def __call__(self) -> float:
        return self.now

    def pause(self, seconds: float) -> None:
        self.pauses.append(seconds)
        self.now += seconds


def fetcher_with(
    responses: list[httpx2.Response], tmp_path: Path
) -> tuple[PoliteFetcher, list[str], FakeClock]:
    requested: list[str] = []
    pending = iter(responses)

    def handler(request: httpx2.Request) -> httpx2.Response:
        requested.append(str(request.url))
        return next(pending)

    clock = FakeClock()
    client = httpx2.Client(transport=httpx2.MockTransport(handler))
    return PoliteFetcher(client, tmp_path, pause=clock.pause, clock=clock), requested, clock


def test_an_answer_is_kept_on_disk_and_never_asked_twice(tmp_path: Path) -> None:
    fetcher, requested, _ = fetcher_with([httpx2.Response(200, json={"ok": 1})], tmp_path)

    first = fetcher.get_json("a/b.json", "https://example.org/x", {"q": "1"}, 2.0)
    second = fetcher.get_json("a/b.json", "https://example.org/x", {"q": "1"}, 2.0)

    assert first == second == {"ok": 1}
    assert len(requested) == 1
    assert (tmp_path / "a" / "b.json").exists()


def test_questions_to_one_host_are_spaced_and_not_found_is_none(tmp_path: Path) -> None:
    fetcher, _, clock = fetcher_with(
        [httpx2.Response(200, json={}), httpx2.Response(404)], tmp_path
    )

    fetcher.get_json("1.json", "https://example.org/1", {}, 2.0)
    assert fetcher.get_json("2.json", "https://example.org/2", {}, 2.0) is None
    assert clock.pauses == [2.0]


def test_a_source_that_keeps_refusing_is_unavailable(tmp_path: Path) -> None:
    fetcher, requested, clock = fetcher_with([httpx2.Response(429)] * 3, tmp_path)

    with pytest.raises(SourceUnavailableError, match="3 essais"):
        fetcher.get_json("x.json", "https://example.org/x", {}, 1.0)
    assert len(requested) == 3
    # Attente croissante entre les essais : 2 s puis 3 s
    assert clock.pauses == [2.0, 3.0]
