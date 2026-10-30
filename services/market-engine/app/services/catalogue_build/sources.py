"""Sources du catalogue élargi : Wikipédia, Wikidata, Yahoo Finance (ADR-016 D1, D2).

- Chaque réponse est gardée sur le disque (`data/raw/catalogue-build`, jamais versionné) : une
  construction interrompue reprend où elle s'était arrêtée, sans redemander.
- Politesse : une question par seconde au plus à Wikimédia, une toutes les 2 secondes à Yahoo
  (même règle que le fil des cotations, ADR-010 D2), sous le nom de Floorlight.
"""

import json
import logging
import time
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import quote

import httpx2

_logger = logging.getLogger(__name__)

WIKIPEDIA_API = "https://{language}.wikipedia.org/w/api.php"
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
# Taux à long terme des États membres (statistiques de convergence, BCE) : un par mois
ECB_LONG_TERM_RATE_URL = (
    "https://data-api.ecb.europa.eu/service/data/IRS/M.{country}.L.L40.CI.0000.EUR.N.Z"
)
# Wikimédia refuse un agent sans moyen de contact (« User-Agent policy », w.wiki/4wJS) : l'adresse
# du projet, jamais celle d'une personne
WIKIMEDIA_HEADERS = {
    "User-Agent": (
        "Floorlight/0.1 (educational market simulator; https://github.com/daliabidi03/floorlight)"
    )
}
WIKIMEDIA_PAUSE_SECONDS = 1.0
YAHOO_PAUSE_SECONDS = 2.0
ECB_PAUSE_SECONDS = 1.0
BATCH_SIZE = 50
NOT_FOUND = 404
TOO_MANY_REQUESTS = 429
SERVER_ERRORS = frozenset({500, 502, 503, 504})
MAX_ATTEMPTS = 3
REFERENCE_RANGE = "1y"

ISIN_PROPERTY = "P946"
LEI_PROPERTY = "P1278"
WEBSITE_PROPERTY = "P856"
CIK_PROPERTY = "P5531"
LANGUAGE_OF_WORK_PROPERTY = "P407"
ENGLISH_ITEM = "Q1860"


@dataclass(frozen=True, slots=True)
class WikidataFacts:
    """Ce que Wikidata (CC0) dit d'une société : identifiants, site officiel, noms."""

    item: str
    isin: str | None
    lei: str | None
    website: str | None
    cik: str | None
    label_en: str | None
    label_fr: str | None


class SourceUnavailableError(Exception):
    """La source n'a pas répondu correctement après plusieurs essais."""


class PoliteFetcher:
    """Questions HTTP espacées par hôte, réponses gardées sur le disque."""

    def __init__(
        self,
        client: httpx2.Client,
        cache: Path,
        pause: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.client = client
        self.cache = cache
        self.pause = pause
        self.clock = clock
        self._last_call: dict[str, float] = {}

    def get_json(
        self,
        cache_key: str,
        url: str,
        parameters: Mapping[str, str],
        interval: float,
        headers: Mapping[str, str] | None = None,
    ) -> dict[str, Any] | None:
        """Réponse JSON, depuis le disque si déjà reçue ; None si la source dit « introuvable »."""
        target = self.cache / cache_key
        if target.exists():
            cached: dict[str, Any] | None = json.loads(target.read_text())
            return cached
        document = self._fetch(url, parameters, interval, headers or {})
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(document, ensure_ascii=False))
        return document

    def _fetch(
        self,
        url: str,
        parameters: Mapping[str, str],
        interval: float,
        headers: Mapping[str, str],
    ) -> dict[str, Any] | None:
        host = httpx2.URL(url).host
        for attempt in range(1, MAX_ATTEMPTS + 1):
            self._wait_turn(host, interval * attempt)
            response = self.client.get(url, params=dict(parameters), headers=dict(headers))
            if response.status_code == NOT_FOUND:
                return None
            is_retryable = response.status_code in SERVER_ERRORS | {TOO_MANY_REQUESTS}
            if not is_retryable:
                response.raise_for_status()
                document: dict[str, Any] = response.json()
                return document
            _logger.warning(
                "nouvel essai", extra={"url": url, "status": response.status_code, "try": attempt}
            )
        raise SourceUnavailableError(f"{url} ne répond pas après {MAX_ATTEMPTS} essais.")

    def _wait_turn(self, host: str, interval: float) -> None:
        last = self._last_call.get(host)
        if last is not None:
            remaining = interval - (self.clock() - last)
            if remaining > 0:
                self.pause(remaining)
        self._last_call[host] = self.clock()


def _batches(values: list[str]) -> Iterable[list[str]]:
    for start in range(0, len(values), BATCH_SIZE):
        yield values[start : start + BATCH_SIZE]


def _file_name(value: str) -> str:
    return quote(value, safe="")


class CatalogueSources:
    """Les trois sources du catalogue élargi, derrière un `PoliteFetcher`."""

    def __init__(self, fetcher: PoliteFetcher) -> None:
        self.fetcher = fetcher

    def wikitext(self, language: str, page: str) -> str:
        """Wikitexte d'une page de Wikipédia (redirections suivies)."""
        document = self.fetcher.get_json(
            f"wikipedia/{language}/{_file_name(page)}.json",
            WIKIPEDIA_API.format(language=language),
            {
                "action": "parse",
                "page": page,
                "prop": "wikitext",
                "format": "json",
                "formatversion": "2",
                "redirects": "1",
            },
            WIKIMEDIA_PAUSE_SECONDS,
            WIKIMEDIA_HEADERS,
        )
        if document is None or "parse" not in document:
            raise SourceUnavailableError(f"Page « {page} » introuvable sur Wikipédia ({language}).")
        wikitext: str = document["parse"]["wikitext"]
        return wikitext

    def wikidata_items(self, language: str, titles: list[str]) -> dict[str, str]:
        """Élément Wikidata de chaque article (titre de la liste → « Q… »), redirections suivies."""
        items: dict[str, str] = {}
        for batch in _batches(sorted(set(titles))):
            document = self.fetcher.get_json(
                f"wikipedia/{language}/items-{_file_name(batch[0])}-{len(batch)}.json",
                WIKIPEDIA_API.format(language=language),
                {
                    "action": "query",
                    "titles": "|".join(batch),
                    "redirects": "1",
                    "prop": "pageprops",
                    "ppprop": "wikibase_item",
                    "format": "json",
                    "formatversion": "2",
                },
                WIKIMEDIA_PAUSE_SECONDS,
                WIKIMEDIA_HEADERS,
            )
            if document is not None:
                items.update(items_of_titles(document, batch))
        return items

    def wikidata_facts(self, items: list[str]) -> dict[str, WikidataFacts]:
        """Identifiants et site officiel de chaque élément Wikidata."""
        facts: dict[str, WikidataFacts] = {}
        for batch in _batches(sorted(set(items))):
            document = self.fetcher.get_json(
                f"wikidata/{batch[0]}-{len(batch)}.json",
                WIKIDATA_API,
                {
                    "action": "wbgetentities",
                    "ids": "|".join(batch),
                    "props": "claims|labels",
                    "languages": "en|fr",
                    "format": "json",
                },
                WIKIMEDIA_PAUSE_SECONDS,
                WIKIMEDIA_HEADERS,
            )
            if document is not None:
                for item, entity in document.get("entities", {}).items():
                    facts[item] = facts_of_entity(item, entity)
        return facts

    def yahoo_chart(self, ticker: str) -> dict[str, Any] | None:
        """Graphique journalier d'un an chez Yahoo Finance ; None si le symbole n'existe pas."""
        return self.fetcher.get_json(
            f"yahoo/{_file_name(ticker)}.json",
            YAHOO_CHART_URL.format(ticker=quote(ticker, safe="")),
            {"range": REFERENCE_RANGE, "interval": "1d"},
            YAHOO_PAUSE_SECONDS,
        )

    def ecb_long_term_rate(self, country: str) -> tuple[str, float] | None:
        """Dernier taux à 10 ans publié d'un pays de la zone euro : (« 2026-09 », taux en %)."""
        document = self.fetcher.get_json(
            f"ecb/irs-{country}.json",
            ECB_LONG_TERM_RATE_URL.format(country=country),
            {"lastNObservations": "1", "format": "jsondata"},
            ECB_PAUSE_SECONDS,
        )
        return None if document is None else last_ecb_observation(document)


def last_ecb_observation(document: Mapping[str, Any]) -> tuple[str, float] | None:
    """Période et valeur de la dernière observation d'une série SDMX-JSON de la BCE."""
    series = document["dataSets"][0]["series"]
    if not series:
        return None
    observations = next(iter(series.values()))["observations"]
    periods = document["structure"]["dimensions"]["observation"][0]["values"]
    last_index = max(int(index) for index in observations)
    return periods[last_index]["id"], float(observations[str(last_index)][0])


def items_of_titles(document: Mapping[str, Any], titles: list[str]) -> dict[str, str]:
    """Titre demandé → élément Wikidata, à travers les titres normalisés et les redirections."""
    query = document.get("query", {})
    renamed = {entry["from"]: entry["to"] for entry in query.get("normalized", [])}
    redirected = {entry["from"]: entry["to"] for entry in query.get("redirects", [])}
    item_of_page = {
        page["title"]: page["pageprops"]["wikibase_item"]
        for page in query.get("pages", [])
        if "wikibase_item" in page.get("pageprops", {})
    }
    result = {}
    for title in titles:
        final = renamed.get(title, title)
        final = redirected.get(final, final)
        item = item_of_page.get(final)
        if item is not None:
            result[title] = item
    return result


def _claim_values(entity: Mapping[str, Any], prop: str) -> list[Mapping[str, Any]]:
    return [
        claim
        for claim in entity.get("claims", {}).get(prop, [])
        if claim.get("rank") != "deprecated"
        and claim.get("mainsnak", {}).get("snaktype") == "value"
    ]


def _first_value(entity: Mapping[str, Any], prop: str) -> str | None:
    claims = sorted(_claim_values(entity, prop), key=lambda claim: claim["rank"] != "preferred")
    if not claims:
        return None
    value: str = claims[0]["mainsnak"]["datavalue"]["value"]
    return value


def official_website(entity: Mapping[str, Any]) -> str | None:
    """Site officiel : rang « préféré » d'abord, puis sans langue ou en anglais, puis le plus court.

    Une société a souvent un site par pays (« apple.com/fr/ ») : on garde l'adresse principale.
    """

    def language_rank(claim: Mapping[str, Any]) -> int:
        languages = [
            qualifier["datavalue"]["value"]["id"]
            for qualifier in claim.get("qualifiers", {}).get(LANGUAGE_OF_WORK_PROPERTY, [])
            if "datavalue" in qualifier
        ]
        return 0 if not languages or ENGLISH_ITEM in languages else 1

    claims = _claim_values(entity, WEBSITE_PROPERTY)
    if not claims:
        return None
    best = min(
        claims,
        key=lambda claim: (
            claim["rank"] != "preferred",
            language_rank(claim),
            len(claim["mainsnak"]["datavalue"]["value"]),
        ),
    )
    website: str = best["mainsnak"]["datavalue"]["value"]
    return website


def facts_of_entity(item: str, entity: Mapping[str, Any]) -> WikidataFacts:
    labels = entity.get("labels", {})
    return WikidataFacts(
        item=item,
        isin=_first_value(entity, ISIN_PROPERTY),
        lei=_first_value(entity, LEI_PROPERTY),
        website=official_website(entity),
        cik=_first_value(entity, CIK_PROPERTY),
        label_en=labels.get("en", {}).get("value"),
        label_fr=labels.get("fr", {}).get("value"),
    )
