"""Téléchargement de l'historique réel (ANA-03, ADR-007 D9) : fichiers bruts, jamais versionnés.

Des sources gratuites, chacune citée à l'écran avec sa licence (table `data_sources`) :
- Yahoo Finance : graphique journalier de chaque action, matière première et devise ;
- Trésor américain : taux au pair quotidiens, un fichier CSV par année ;
- BCE : taux zéro de la courbe AAA de la zone euro, un seul fichier CSV ;
- Bundesbank : taux zéro des titres fédéraux allemands (Svensson), un seul fichier CSV ;
- BRI, OCDE et BCE : indicateurs macroéconomiques des zones des devises (`macro_sources.py`) ;
- SEC EDGAR et filings.xbrl.org : comptes annuels des actions (`fundamentals_sources.py`).

Le dossier reçoit aussi `manifest.json` : adresse, date de récupération, taille et empreinte
SHA-256 de chaque fichier. L'import (`history_import.py`) ne lit que ce dossier.
"""

import hashlib
import json
import logging
import time
from collections.abc import Callable, Mapping
from dataclasses import asdict, dataclass
from datetime import UTC, date, datetime
from datetime import time as day_time
from pathlib import Path
from typing import Any

import httpx2

from app.services.fundamentals_sources import (
    COMPANY_FILINGS,
    ESEF_FILINGS_API,
    ESEF_SOURCE,
    SEC_SOURCE,
    CompanyFiling,
    esef_report_location,
    sec_company_facts_url,
)
from app.services.macro_sources import MACRO_DATASETS

_logger = logging.getLogger(__name__)

# Depuis 2007 : assez pour 5 ans (ANA-03) et pour rejouer la crise de 2008 (EXT-01).
HISTORY_START = date(2007, 1, 1)
YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{ticker}"
TREASURY_PAR_YIELDS_URL = (
    "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/"
    "daily-treasury-rates.csv/{year}/all"
)
ECB_SPOT_RATES_URL = (
    "https://data-api.ecb.europa.eu/service/data/YC/B.U2.EUR.4F.G_N_A.SV_C_YM.{keys}"
)
ECB_TENORS = ("3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "15Y", "20Y", "30Y")
# Bundesbank, structure par terme des titres fédéraux (Svensson) : une série par maturité, toutes
# dans un seul CSV (format SDMX « long », demandé par l'en-tête Accept)
BUNDESBANK_ZERO_YIELDS_URL = (
    "https://api.statistiken.bundesbank.de/rest/data/BBSIS/"
    "D.I.ZST.ZI.EUR.S1311.B.A604.{tenors}.R.A.A._Z._Z.A"
)
BUNDESBANK_TENORS = (
    "R01XX",
    "R02XX",
    "R03XX",
    "R05XX",
    "R07XX",
    "R10XX",
    "R15XX",
    "R20XX",
    "R30XX",
)
BUNDESBANK_CSV = {"Accept": "text/csv"}
MANIFEST = "manifest.json"
# Les derniers dépôts ESEF d'une société : le plus récent en fait partie.
ESEF_LISTING_SIZE = 5
# Floorlight se présente sous son propre nom, sans imiter un navigateur (ADR-010) : sans en-tête
# User-Agent, ou avec celui d'une bibliothèque Python, Yahoo refuse la requête (HTTP 429).
USER_AGENT = "Floorlight/0.1 (educational market simulator)"
TIMEOUT_SECONDS = 30.0
# Politesse envers les serveurs : une pause entre deux requêtes, et 3 essais au plus.
PAUSE_SECONDS = 0.5
MAX_ATTEMPTS = 3
RETRY_STATUSES = frozenset({429, 500, 502, 503, 504})


@dataclass(frozen=True, slots=True)
class DownloadedFile:
    path: str
    url: str
    source: str
    bytes: int
    sha256: str


def yahoo_file(symbol: str) -> str:
    return f"yahoo/{symbol}.json"


def treasury_file(year: int) -> str:
    return f"us-treasury/par-yields-{year}.csv"


ECB_FILE = "ecb/aaa-spot-rates.csv"
BUNDESBANK_FILE = "bundesbank/zero-yields.csv"


class HistoryDownloader:
    """Télécharge les fichiers bruts dans `folder` ; `pause` est remplacée dans les tests."""

    def __init__(
        self,
        client: httpx2.Client,
        folder: Path,
        pause: Callable[[float], None] = time.sleep,
        sec_contact: str | None = None,
    ) -> None:
        self.client = client
        self.folder = folder
        self.pause = pause
        self.sec_contact = sec_contact
        self.files: list[DownloadedFile] = []
        # Sociétés dont les comptes SEC n'ont pas été demandés : pas d'adresse de contact
        self.skipped_sec: list[str] = []

    def download_all(
        self,
        history_symbols: Mapping[str, str],
        since: date,
        today: date,
        *,
        prices_only: bool = False,
    ) -> list[DownloadedFile]:
        start = int(datetime.combine(since, day_time(0), tzinfo=UTC).timestamp())
        end = int(datetime.combine(today, day_time(0), tzinfo=UTC).timestamp())
        for symbol, ticker in history_symbols.items():
            self._fetch(
                yahoo_file(symbol),
                YAHOO_CHART_URL.format(ticker=ticker),
                "YAHOO_FINANCE",
                {"period1": start, "period2": end, "interval": "1d", "events": "history"},
            )
        for year in range(since.year, today.year + 1):
            self._fetch(
                treasury_file(year),
                TREASURY_PAR_YIELDS_URL.format(year=year),
                "US_TREASURY",
                {
                    "type": "daily_treasury_yield_curve",
                    "field_tdr_date_value": year,
                    "_format": "csv",
                },
            )
        self._fetch(
            ECB_FILE,
            ECB_SPOT_RATES_URL.format(keys="+".join(f"SR_{tenor}" for tenor in ECB_TENORS)),
            "ECB_YIELD_CURVE",
            {"format": "csvdata", "detail": "dataonly", "startPeriod": since.isoformat()},
        )
        self._fetch(
            BUNDESBANK_FILE,
            BUNDESBANK_ZERO_YIELDS_URL.format(tenors="+".join(BUNDESBANK_TENORS)),
            "BUNDESBANK_YIELD_CURVE",
            {"startPeriod": since.isoformat()},
            BUNDESBANK_CSV,
        )
        # Cours et courbes seulement : ni séries macroéconomiques ni comptes annuels
        if prices_only:
            return self.files
        for dataset in MACRO_DATASETS:
            self._fetch(
                dataset.file,
                dataset.url,
                dataset.source,
                {**dataset.parameters, "startPeriod": since.year},
            )
        for company in COMPANY_FILINGS:
            self._fetch_company_report(company)
        return self.files

    def _fetch_company_report(self, company: CompanyFiling) -> None:
        """Comptes annuels : `companyfacts` de la SEC, ou dernier rapport ESEF (deux requêtes :
        la liste des dépôts de la société, puis le rapport le plus récent)."""
        if company.source == SEC_SOURCE:
            if self.sec_contact is None:
                self.skipped_sec.append(company.symbol)
                return
            self._fetch(
                company.download_file,
                sec_company_facts_url(company),
                SEC_SOURCE,
                {},
                {"User-Agent": sec_user_agent(self.sec_contact)},
            )
            return
        listing = self._fetch(
            company.listing_file,
            ESEF_FILINGS_API,
            ESEF_SOURCE,
            {
                "filter[entity.identifier]": company.identifier,
                # Sans tri, l'API rend les dépôts les plus anciens d'abord
                "sort": "-date_added",
                "page[size]": ESEF_LISTING_SIZE,
            },
        )
        report_json_url, _ = esef_report_location(json.loads(listing))
        self._fetch(company.download_file, report_json_url, ESEF_SOURCE, {})

    def write_manifest(self, retrieved_at: datetime) -> Path:
        manifest = self.folder / MANIFEST
        content = {
            "retrievedAt": retrieved_at.isoformat().replace("+00:00", "Z"),
            "files": [asdict(file) for file in self.files],
        }
        manifest.write_text(json.dumps(content, indent=2, ensure_ascii=False) + "\n")
        return manifest

    def chart(self, ticker: str, since: date, until: datetime) -> dict[str, Any]:
        """Le graphique journalier Yahoo d'un instrument, de `since` (minuit UTC) à `until`, lu
        sans fichier : pour le prolongement quotidien de l'historique (EXT-242), mêmes pauses et
        mêmes essais que le téléchargement complet."""
        start = int(datetime.combine(since, day_time(0), tzinfo=UTC).timestamp())
        parameters: dict[str, str | int] = {
            "period1": start,
            "period2": int(until.timestamp()),
            "interval": "1d",
            "events": "history",
        }
        response = self._get_with_retries(YAHOO_CHART_URL.format(ticker=ticker), parameters)
        document: dict[str, Any] = response.json()
        return document

    def _fetch(
        self,
        relative_path: str,
        url: str,
        source: str,
        parameters: Mapping[str, str | int],
        headers: Mapping[str, str] | None = None,
    ) -> bytes:
        response = self._get_with_retries(url, parameters, headers)
        content = response.content
        target = self.folder / relative_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(content)
        self.files.append(
            DownloadedFile(
                path=relative_path,
                url=str(response.url),
                source=source,
                bytes=len(content),
                sha256=hashlib.sha256(content).hexdigest(),
            )
        )
        _logger.info("fichier téléchargé", extra={"path": relative_path, "bytes": len(content)})
        return content

    def _get_with_retries(
        self,
        url: str,
        parameters: Mapping[str, str | int],
        headers: Mapping[str, str] | None = None,
    ) -> httpx2.Response:
        for attempt in range(1, MAX_ATTEMPTS + 1):
            self.pause(PAUSE_SECONDS * attempt)
            response = self.client.get(url, params=dict(parameters), headers=dict(headers or {}))
            if response.status_code not in RETRY_STATUSES or attempt == MAX_ATTEMPTS:
                response.raise_for_status()
                return response
            _logger.warning(
                "nouvel essai", extra={"url": url, "status": response.status_code, "try": attempt}
            )
        raise AssertionError("inatteignable : la boucle rend une réponse ou lève une erreur")


def sec_user_agent(contact: str) -> str:
    """En-tête demandé par la SEC : le nom de l'outil, puis une adresse de contact.

    « Please declare your user agent in request headers: Sample Company Name
    AdminContact@<sample company domain>.com » (sec.gov, Accessing EDGAR Data)."""
    return f"{USER_AGENT} {contact}"


def http_client() -> httpx2.Client:
    return httpx2.Client(
        headers={"User-Agent": USER_AGENT},
        timeout=TIMEOUT_SECONDS,
        follow_redirects=True,
    )
