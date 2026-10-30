"""Cours officiels du dinar tunisien publiés par la Banque centrale de Tunisie (ADR-010).

La BCT publie chaque jour ouvré, en HTML seulement, les « cours moyens des devises cotées en dinar
tunisien sur le marché des changes interbancaire » : une ligne par devise (sigle, unité, valeur,
virgule décimale). La page d'archive renvoie la dernière journée publiée à une date donnée ou
avant : celle d'aujourd'hui donne le dernier cours, celle de la veille de ce cours, la clôture
précédente.

Un cours officiel ne bouge pas dans la journée : ouverture, plus haut, plus bas et dernier cours
sont égaux. Les deux pages lues sont gardées 10 minutes : la BCT n'est interrogée que quelques
fois par heure.
"""

import re
from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal, InvalidOperation
from zoneinfo import ZoneInfo

import httpx2

from app.services.market_data_provider import (
    TOO_MANY_REQUESTS,
    ProviderQuotaError,
    ProviderQuote,
    ProviderUnavailableError,
)

BCT_ARCHIVE_URL = "https://www.bct.gov.tn/bct/siteprod/cours_archiv.jsp"
BCT_ENCODING = "iso-8859-1"
TUNIS = ZoneInfo("Africa/Tunis")
CACHE_LIFETIME = timedelta(minutes=10)

_DAY_PATTERN = re.compile(r"Journ\S*e du (\d{2})/(\d{2})/(\d{4})")
_ROW_PATTERN = re.compile(
    r"<td[^>]*>\s*([A-Z]{3})\s*</td>\s*"
    r"<td[^>]*>\s*<div[^>]*>\s*(\d+)\s*</div>\s*</td>\s*"
    r"<td[^>]*>\s*<div[^>]*>\s*([\d\s.,]+?)\s*</div>\s*</td>",
)


@dataclass(frozen=True, slots=True)
class BctRates:
    """Une journée de cours : dinars pour UNE unité de chaque devise."""

    day: date
    rates: Mapping[str, Decimal]


def parse_bct_rates(html: str) -> BctRates:
    """Journée et cours lus dans la page ; ValueError si l'un ou l'autre manque."""
    day_match = _DAY_PATTERN.search(html)
    if day_match is None:
        raise ValueError("journée des cours introuvable")
    day_number, month, year = (int(part) for part in day_match.groups())
    rates: dict[str, Decimal] = {}
    for code, unit, value in _ROW_PATTERN.findall(html):
        try:
            per_unit = Decimal(value.replace(" ", "").replace(",", ".")) / Decimal(unit)
        except (InvalidOperation, ZeroDivisionError) as error:
            raise ValueError(f"cours illisible pour {code} : {value!r}") from error
        rates.setdefault(code, per_unit)
    if not rates:
        raise ValueError("aucun cours dans la page")
    return BctRates(date(year, month, day_number), rates)


class BctRatesProvider:
    """Cours d'une devise en dinars : `ticker` est le sigle de la devise (USD, EUR…)."""

    def __init__(self, client: httpx2.Client, now: Callable[[], datetime]) -> None:
        self.client = client
        self.now = now
        self._pages: dict[date, tuple[datetime, BctRates]] = {}

    def latest_quote(self, ticker: str) -> ProviderQuote:
        today = self.now().astimezone(TUNIS).date()
        latest = self.rates_on_or_before(today)
        previous = self.rates_on_or_before(latest.day - timedelta(days=1))
        price = latest.rates.get(ticker)
        previous_close = previous.rates.get(ticker)
        if price is None or previous_close is None:
            raise ProviderUnavailableError(f"{ticker} : devise absente des cours de la BCT")
        return ProviderQuote(
            price=price,
            previous_close=previous_close,
            open=price,
            high=price,
            low=price,
            volume=0,
            # Un cours de la journée : daté du début de cette journée, à Tunis
            quoted_at=datetime.combine(latest.day, time(0), TUNIS).astimezone(UTC),
        )

    def rates_on_or_before(self, day: date) -> BctRates:
        """Cours de la dernière journée publiée, ce jour-là ou avant (page gardée 10 minutes)."""
        now = self.now()
        cached = self._pages.get(day)
        if cached is not None and now - cached[0] < CACHE_LIFETIME:
            return cached[1]
        try:
            response = self.client.get(
                BCT_ARCHIVE_URL, params={"input": day.isoformat(), "langue": ""}
            )
        except httpx2.HTTPError as error:
            raise ProviderUnavailableError(f"BCT : {type(error).__name__}") from error
        if response.status_code == TOO_MANY_REQUESTS:
            raise ProviderQuotaError("BCT : trop de requêtes (HTTP 429)")
        if response.status_code != httpx2.codes.OK:
            raise ProviderUnavailableError(f"BCT : HTTP {response.status_code}")
        try:
            rates = parse_bct_rates(response.content.decode(BCT_ENCODING))
        except ValueError as error:
            raise ProviderUnavailableError(f"BCT : {error}") from error
        self._pages[day] = (now, rates)
        return rates
