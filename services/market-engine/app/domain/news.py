"""Fil d'actualités financières (UI-06, OBJ-03, ADR-007 D16).

Seuls le titre, le lien, la date, l'éditeur et des étiquettes sont gardés : jamais le texte ni
le résumé de l'article (CLAUDE.md §10). Les étiquettes relient l'article aux instruments (flux
Yahoo Finance d'un instrument) ou aux zones monétaires (communiqués d'une banque centrale).
"""

import html
import re
from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum
from urllib.parse import urlsplit

# Un titre plus long est coupé : c'est un titre, pas un texte.
MAX_TITLE_LENGTH = 300
MAX_LINK_LENGTH = 2000
SAFE_LINK_SCHEMES = frozenset({"http", "https"})
_SPACES = re.compile(r"\s+")


@dataclass(frozen=True, slots=True)
class FeedItem:
    """Un article lu dans un flux, avant d'être rattaché à son flux."""

    title: str
    link: str
    published_at: datetime


@dataclass(frozen=True, slots=True)
class NewsArticle:
    title: str
    link: str
    published_at: datetime
    feed_code: str
    publisher: str
    source: str
    language: str
    symbols: tuple[str, ...]
    zones: tuple[str, ...]


def clean_title(raw: str) -> str:
    """Titre affichable : entités HTML décodées, espaces réduits, longueur bornée."""
    title = _SPACES.sub(" ", html.unescape(raw)).strip()
    if len(title) <= MAX_TITLE_LENGTH:
        return title
    return title[: MAX_TITLE_LENGTH - 1].rstrip() + "…"


def is_safe_link(link: str) -> bool:
    """Seuls les liens web (http, https) sont gardés : un lien « javascript: » placé dans un
    flux s'exécuterait au clic dans la page."""
    if not link or len(link) > MAX_LINK_LENGTH:
        return False
    parts = urlsplit(link)
    return parts.scheme.lower() in SAFE_LINK_SCHEMES and bool(parts.netloc)


class FeedLanguage(StrEnum):
    """Langues des titres acceptées (ISO 639-1)."""

    ENGLISH = "en"
    FRENCH = "fr"
    GERMAN = "de"


@dataclass(frozen=True, slots=True)
class NewsFeed:
    """Un flux RSS configuré, et ce que ses articles concernent."""

    code: str
    source: str
    publisher: str
    url: str
    language: str
    symbols: tuple[str, ...]
    zones: tuple[str, ...]
