"""Téléchargement des logos des instruments (EXT-65, ADR-055).

Wikidata dit quel fichier de Wikimedia Commons montre le logo, le drapeau ou la matière première ;
Commons donne sa vignette, sa licence et son auteur. Chaque image devient un carré de 96 px en
WebP, puis est gardée en base (`instrument_logos`) : le navigateur ne va jamais chercher
une image chez Wikimedia.
"""

import html
import io
import re
import urllib.parse
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

import httpx2
from PIL import Image

from app.domain.instrument_logo import LogoKind, LogoTarget

# Politique des robots de Wikimedia (https://w.wiki/4wJS) : un client sans lien de contact est
# refusé (HTTP 403, vérifié le 10/11/2026). Le lien public du responsable du projet, jamais une
# adresse e-mail.
WIKIMEDIA_USER_AGENT = (
    "Floorlight/0.1 (https://github.com/daliabidi03; projet pedagogique ESPRIT) httpx2"
)
WIKIMEDIA_TIMEOUT_SECONDS = 30.0
WIKIDATA_API = "https://www.wikidata.org/w/api.php"
WIKIDATA_SPARQL = "https://query.wikidata.org/sparql"
COMMONS_API = "https://commons.wikimedia.org/w/api.php"
# Limite des API de Wikimedia pour une question groupée
BATCH_SIZE = 50
# Vignette demandée à Commons, puis réduite ici
THUMBNAIL_WIDTH = 160
SIDE_PX = 96
# Marge autour d'un logo de société, dans son carré : un logo en largeur reste entier
LOGO_MARGIN_RATIO = 0.08
WEBP_QUALITY = 82
MAX_AUTHOR_LENGTH = 160
# Logo d'une société : « petit logo ou icône » d'abord, sinon « logo » ; image d'une chose : P18
COMPANY_LOGO_PROPERTIES = ("P8972", "P154")
IMAGE_PROPERTY = "P18"
FLAG_PROPERTY = "P41"
EUROPEAN_UNION_ITEM = "Q458"
# Drapeau en vigueur de chaque pays (sans date de fin), avec son code ISO 3166-1
FLAGS_QUERY = """
SELECT ?code ?flag WHERE {
  ?country wdt:P297 ?code ; p:P41 ?statement .
  ?statement ps:P41 ?flag .
  FILTER NOT EXISTS { ?statement pq:P582 [] }
}
"""


@dataclass(frozen=True, slots=True)
class CommonsFile:
    """Un fichier de Commons : sa vignette, sa page, sa licence et son auteur."""

    title: str
    thumbnail_url: str
    page_url: str
    licence: str
    author: str | None


@dataclass(frozen=True, slots=True)
class DownloadedLogo:
    symbol: str
    kind: LogoKind
    media_type: str
    image: bytes
    source_page: str
    licence: str
    author: str | None
    fetched_at: datetime


class LogoSource(Protocol):
    def item_files(self, items: Sequence[str], properties: Sequence[str]) -> dict[str, str]: ...

    def country_flags(self) -> dict[str, str]: ...

    def commons_files(self, titles: Sequence[str]) -> dict[str, CommonsFile]: ...

    def download(self, url: str) -> bytes: ...


def wikimedia_client() -> httpx2.Client:
    return httpx2.Client(
        headers={"User-Agent": WIKIMEDIA_USER_AGENT},
        timeout=WIKIMEDIA_TIMEOUT_SECONDS,
        follow_redirects=True,
    )


def _batches[T](items: Sequence[T]) -> Iterable[Sequence[T]]:
    for start in range(0, len(items), BATCH_SIZE):
        yield items[start : start + BATCH_SIZE]


def _plain_text(value: str) -> str:
    """Le texte d'un champ HTML de Commons (auteur), sans balises."""
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", value))).strip()


class WikimediaLogoSource:
    """Wikidata et Wikimedia Commons, sans clé ; une question à la fois."""

    def __init__(self, client: httpx2.Client) -> None:
        self.client = client

    def _get(self, url: str, params: dict[str, str]) -> dict[str, object]:
        response = self.client.get(url, params=params)
        response.raise_for_status()
        document: dict[str, object] = response.json()
        return document

    def item_files(self, items: Sequence[str], properties: Sequence[str]) -> dict[str, str]:
        """Le fichier de chaque élément : celui de la première propriété renseignée."""
        files: dict[str, str] = {}
        for batch in _batches(sorted(set(items))):
            document = self._get(
                WIKIDATA_API,
                {
                    "action": "wbgetentities",
                    "ids": "|".join(batch),
                    "props": "claims",
                    "format": "json",
                },
            )
            entities = document.get("entities")
            for item, entity in (entities if isinstance(entities, dict) else {}).items():
                claims = entity.get("claims", {}) if isinstance(entity, dict) else {}
                for prop in properties:
                    values = [
                        claim.get("mainsnak", {}).get("datavalue", {}).get("value")
                        for claim in claims.get(prop, [])
                    ]
                    found = next((value for value in values if isinstance(value, str)), None)
                    if found is not None:
                        files[item] = found
                        break
        return files

    def country_flags(self) -> dict[str, str]:
        document = self._get(WIKIDATA_SPARQL, {"query": FLAGS_QUERY, "format": "json"})
        results = document.get("results")
        bindings = results.get("bindings", []) if isinstance(results, dict) else []
        flags: dict[str, str] = {}
        for row in bindings:
            code = row["code"]["value"].upper()
            title = urllib.parse.unquote(row["flag"]["value"].rsplit("/", 1)[-1])
            flags.setdefault(code, title)
        european = self.item_files([EUROPEAN_UNION_ITEM], [FLAG_PROPERTY])
        if EUROPEAN_UNION_ITEM in european:
            flags["EU"] = european[EUROPEAN_UNION_ITEM]
        return flags

    def commons_files(self, titles: Sequence[str]) -> dict[str, CommonsFile]:
        files: dict[str, CommonsFile] = {}
        for batch in _batches(sorted(set(titles))):
            document = self._get(
                COMMONS_API,
                {
                    "action": "query",
                    "titles": "|".join(f"File:{title}" for title in batch),
                    "prop": "imageinfo",
                    "iiprop": "url|extmetadata",
                    "iiurlwidth": str(THUMBNAIL_WIDTH),
                    "format": "json",
                },
            )
            query = document.get("query")
            pages = query.get("pages", {}) if isinstance(query, dict) else {}
            for page in pages.values():
                info = (page.get("imageinfo") or [None])[0]
                if not info:
                    continue
                metadata = info.get("extmetadata", {})
                licence = metadata.get("LicenseShortName", {}).get("value")
                if not licence:
                    continue
                author = _plain_text(metadata.get("Artist", {}).get("value", "")) or None
                title = str(page["title"]).removeprefix("File:")
                files[title] = CommonsFile(
                    title=title,
                    thumbnail_url=info["thumburl"],
                    page_url=info["descriptionurl"],
                    licence=_plain_text(licence),
                    author=None if author is None else author[:MAX_AUTHOR_LENGTH],
                )
        return files

    def download(self, url: str) -> bytes:
        response = self.client.get(url)
        response.raise_for_status()
        return response.content


def shrink_to_webp(image: bytes, kind: LogoKind) -> bytes:
    """Un carré de 96 px en WebP, prêt à remplir un rond à l'écran : un drapeau ou une photo est
    recadré au centre ; un logo de société est posé entier au centre, avec une marge, sur un fond
    transparent (l'écran met un fond blanc)."""
    with Image.open(io.BytesIO(image)) as opened:
        picture = opened.convert("RGBA")
    if kind is LogoKind.COMPANY_LOGO:
        inner = round(SIDE_PX * (1 - 2 * LOGO_MARGIN_RATIO))
        picture.thumbnail((inner, inner), Image.Resampling.LANCZOS)
        square = Image.new("RGBA", (SIDE_PX, SIDE_PX), (255, 255, 255, 0))
        square.paste(picture, ((SIDE_PX - picture.width) // 2, (SIDE_PX - picture.height) // 2))
    else:
        side = min(picture.size)
        left, top = (picture.width - side) // 2, (picture.height - side) // 2
        square = picture.crop((left, top, left + side, top + side)).resize(
            (SIDE_PX, SIDE_PX), Image.Resampling.LANCZOS
        )
    output = io.BytesIO()
    square.save(output, "WEBP", quality=WEBP_QUALITY, method=6)
    return output.getvalue()


def _title_of(title: str) -> str:
    """Wikidata écrit les noms de fichier avec des espaces ; Commons aussi."""
    return title.replace("_", " ")


def collect_logos(
    targets: Sequence[LogoTarget], source: LogoSource, now: datetime
) -> tuple[list[DownloadedLogo], list[str]]:
    """Les logos trouvés, et les symboles sans image (monogramme à l'écran)."""
    items = [target.wikidata_item for target in targets if target.wikidata_item is not None]
    company_items = {
        target.wikidata_item for target in targets if target.kind is LogoKind.COMPANY_LOGO
    }
    company_files = source.item_files(
        [item for item in items if item in company_items], COMPANY_LOGO_PROPERTIES
    )
    commodity_files = source.item_files(
        [item for item in items if item not in company_items], (IMAGE_PROPERTY,)
    )
    flags = source.country_flags() if any(t.kind is LogoKind.FLAG for t in targets) else {}

    def file_of(target: LogoTarget) -> str | None:
        if target.kind is LogoKind.FLAG:
            return flags.get(target.country_code or "")
        files = company_files if target.kind is LogoKind.COMPANY_LOGO else commodity_files
        return files.get(target.wikidata_item or "")

    wanted = {target.symbol: file_of(target) for target in targets}
    commons = source.commons_files(
        [_title_of(title) for title in wanted.values() if title is not None]
    )
    logos: list[DownloadedLogo] = []
    missing: list[str] = []
    downloaded: dict[str, bytes] = {}
    for target in targets:
        title = wanted[target.symbol]
        found = None if title is None else commons.get(_title_of(title))
        if found is None:
            missing.append(target.symbol)
            continue
        if found.title not in downloaded:
            downloaded[found.title] = shrink_to_webp(
                source.download(found.thumbnail_url), target.kind
            )
        logos.append(
            DownloadedLogo(
                symbol=target.symbol,
                kind=target.kind,
                media_type="image/webp",
                image=downloaded[found.title],
                source_page=found.page_url,
                licence=found.licence,
                author=found.author,
                fetched_at=now,
            )
        )
    return logos, missing
