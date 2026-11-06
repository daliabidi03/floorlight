"""Fil d'actualités financières (UI-06, OBJ-03, ADR-007 D16, ADR-011).

Seuls le titre, le lien, la date, l'éditeur et des étiquettes sont gardés : jamais le texte ni
le résumé de l'article (CLAUDE.md §10). Les étiquettes relient l'article aux instruments (flux
Yahoo Finance d'un instrument, ou instrument cité dans le titre) et aux zones monétaires
(communiqués d'une banque centrale, actualité tunisienne).
"""

import html
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum
from functools import lru_cache
from urllib.parse import urlsplit, urlunsplit

from app.domain.instrument import AssetClass

# Un titre plus long est coupé : c'est un titre, pas un texte.
MAX_TITLE_LENGTH = 300
MAX_LINK_LENGTH = 2000
SAFE_LINK_SCHEMES = frozenset({"http", "https"})
_SPACES = re.compile(r"\s+")
# La Banque nationale suisse écrit la date dans ses titres : « 2026-11-05 - Martin Schlegel: … »
_DATE_IN_TITLE = re.compile(r"(?:^|(?<= - ))\d{4}-\d{2}-\d{2} - ")


@dataclass(frozen=True, slots=True)
class FeedItem:
    """Un article lu dans un flux, avant d'être rattaché à son flux."""

    title: str
    link: str
    published_at: datetime


class NewsTheme(StrEnum):
    """De quoi parlent les titres d'un flux."""

    MARKETS = "MARKETS"
    ECONOMY = "ECONOMY"
    COMPANIES = "COMPANIES"
    COMMODITIES = "COMMODITIES"
    CURRENCIES = "CURRENCIES"
    CENTRAL_BANKS = "CENTRAL_BANKS"
    AFRICA = "AFRICA"
    TUNISIA = "TUNISIA"


class NewsPeriod(StrEnum):
    """Fenêtre glissante des titres montrés : les dernières 24 heures, 7 jours ou 30 jours."""

    DAY = "DAY"
    WEEK = "WEEK"
    MONTH = "MONTH"


NEWS_PERIOD_LENGTHS: Mapping[NewsPeriod, timedelta] = {
    NewsPeriod.DAY: timedelta(hours=24),
    NewsPeriod.WEEK: timedelta(days=7),
    NewsPeriod.MONTH: timedelta(days=30),
}


class NewsZone(StrEnum):
    """Zones monétaires dont parlent des flux : celles des banques centrales suivies, et la
    Tunisie (actualité économique tunisienne)."""

    US = "US"
    EUROZONE = "EA"
    UNITED_KINGDOM = "GB"
    JAPAN = "JP"
    SWITZERLAND = "CH"
    CANADA = "CA"
    TUNISIA = "TN"


NEWS_ZONE_OF_CURRENCY: Mapping[str, NewsZone] = {
    "USD": NewsZone.US,
    "EUR": NewsZone.EUROZONE,
    "GBP": NewsZone.UNITED_KINGDOM,
    "JPY": NewsZone.JAPAN,
    "CHF": NewsZone.SWITZERLAND,
    "CAD": NewsZone.CANADA,
    "TND": NewsZone.TUNISIA,
}

# Les thèmes qui parlent d'une classe d'actifs, en plus des titres qui citent ses instruments
THEMES_OF_CLASS: Mapping[AssetClass, tuple[NewsTheme, ...]] = {
    AssetClass.EQUITY: (NewsTheme.COMPANIES,),
    AssetClass.BOND: (NewsTheme.CENTRAL_BANKS,),
    AssetClass.COMMODITY: (NewsTheme.COMMODITIES,),
    AssetClass.FOREX: (NewsTheme.CURRENCIES,),
    AssetClass.INDEX: (NewsTheme.MARKETS,),
}


@dataclass(frozen=True, slots=True)
class NewsArticle:
    title: str
    link: str
    published_at: datetime
    feed_code: str
    publisher: str
    source: str
    attribution: str
    language: str
    theme: NewsTheme
    symbols: tuple[str, ...]
    zones: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class NewsKeyword:
    """Un mot qui, dans un titre, désigne un instrument (« Airbus », « Brent », « dinar »)."""

    symbol: str
    keyword: str
    is_case_sensitive: bool


# Apostrophes typographiques (U+2019, U+2018) ramenées à l'apostrophe droite
_APOSTROPHES = str.maketrans({"\u2019": "'", "\u2018": "'"})


@lru_cache(maxsize=512)
def _keyword_pattern(keyword: str, is_case_sensitive: bool) -> re.Pattern[str]:
    """Le mot entier seulement : « gold » ne se trouve pas dans « Goldman »."""
    flags = 0 if is_case_sensitive else re.IGNORECASE
    return re.compile(rf"(?<!\w){re.escape(keyword.translate(_APOSTROPHES))}(?!\w)", flags)


def instruments_cited(title: str, keywords: Sequence[NewsKeyword]) -> tuple[str, ...]:
    """Instruments dont le titre cite un des mots, triés."""
    text = title.translate(_APOSTROPHES)
    return tuple(
        sorted(
            {
                keyword.symbol
                for keyword in keywords
                if _keyword_pattern(keyword.keyword, keyword.is_case_sensitive).search(text)
            }
        )
    )


def clean_title(raw: str) -> str:
    """Titre affichable : entités HTML décodées, espaces réduits, sans la date que la source y écrit
    (elle est déjà celle de l'article), longueur bornée."""
    title = _DATE_IN_TITLE.sub("", _SPACES.sub(" ", html.unescape(raw)).strip())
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


def secure_link(link: str) -> str:
    """Le lien d'un article en HTTPS : un flux officiel publie parfois ses liens en HTTP (Banque du
    Japon, relevé du 06/11/2026), et Floorlight n'envoie personne sur une page en clair."""
    parts = urlsplit(link)
    return urlunsplit(parts._replace(scheme="https")) if parts.scheme.lower() == "http" else link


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
    theme: NewsTheme = NewsTheme.MARKETS
