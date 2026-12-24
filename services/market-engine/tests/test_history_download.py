"""Téléchargement de l'historique réel, avec un faux serveur HTTP (aucun accès au réseau)."""

import json
from datetime import UTC, date, datetime
from pathlib import Path

import httpx2
import pytest

from app.services.fundamentals_sources import COMPANY_FILINGS, SEC_SOURCE, CompanyFiling
from app.services.history_download import (
    BUNDESBANK_FILE,
    ECB_FILE,
    MANIFEST,
    USER_AGENT,
    HistoryDownloader,
    treasury_file,
    yahoo_file,
)
from app.services.macro_sources import MACRO_DATASETS

TODAY = date(2026, 10, 27)
AIRBUS = "MINO79WLOO247M1IL051"
SINCE = date(2025, 1, 1)
# Adresse fictive (domaine réservé à la documentation, RFC 2606)
SEC_CONTACT = "contact@example.org"


def company_files(company: CompanyFiling) -> list[str]:
    """Fichiers d'une société : `companyfacts` (SEC), ou liste des dépôts puis rapport (ESEF)."""
    if company.source == SEC_SOURCE:
        return [company.download_file]
    return [company.listing_file, company.download_file]


def esef_listing(request: httpx2.Request) -> dict[str, object]:
    """Liste des dépôts ESEF d'une société : un rapport 2024, puis le rapport 2025."""
    lei = request.url.params["filter[entity.identifier]"]
    return {
        "data": [
            {
                "attributes": {
                    "period_end": f"{year}-12-31",
                    "json_url": f"/{lei}/{year}-12-31/report.json",
                    "report_url": f"/{lei}/{year}-12-31/report.xhtml",
                }
            }
            for year in (2024, 2025)
        ]
    }


def serve(responses: dict[str, list[int]]) -> tuple[httpx2.Client, list[httpx2.Request]]:
    """Faux serveur : pour chaque hôte, la suite des codes HTTP à rendre (200 ensuite)."""
    received: list[httpx2.Request] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        received.append(request)
        statuses = responses.get(request.url.host, [])
        status = statuses.pop(0) if statuses else 200
        if request.url.path == "/api/filings":
            return httpx2.Response(status, json=esef_listing(request))
        return httpx2.Response(status, content=f"contenu de {request.url.path}".encode())

    client = httpx2.Client(
        transport=httpx2.MockTransport(handler), headers={"User-Agent": USER_AGENT}
    )
    return client, received


def test_every_file_is_written_with_its_source_and_fingerprint(tmp_path: Path) -> None:
    client, received = serve({})
    downloader = HistoryDownloader(client, tmp_path, pause=lambda _: None, sec_contact=SEC_CONTACT)

    files = downloader.download_all({"KO": "KO", "TTE": "TTE.PA"}, SINCE, TODAY)
    downloader.write_manifest(datetime(2026, 10, 27, 22, 58, tzinfo=UTC))

    assert [file.path for file in files] == [
        yahoo_file("KO"),
        yahoo_file("TTE"),
        treasury_file(2025),
        treasury_file(2026),
        ECB_FILE,
        BUNDESBANK_FILE,
        *(dataset.file for dataset in MACRO_DATASETS),
        *(file for company in COMPANY_FILINGS for file in company_files(company)),
    ]
    assert "fundamentals/sec-7203.json" in [file.path for file in files]
    assert "fundamentals/esef-MC.json" in [file.path for file in files]
    assert (tmp_path / "yahoo" / "TTE.json").read_text() == "contenu de /v8/finance/chart/TTE.PA"
    manifest = json.loads((tmp_path / MANIFEST).read_text())
    assert manifest["retrievedAt"] == "2026-10-27T22:58:00Z"
    assert manifest["files"][0]["source"] == "YAHOO_FINANCE"
    assert manifest["files"][2]["source"] == "US_TREASURY"
    assert manifest["files"][4]["source"] == "ECB_YIELD_CURVE"
    assert manifest["files"][5]["source"] == "BUNDESBANK_YIELD_CURVE"
    assert {file["source"] for file in manifest["files"][6:]} == {
        "BIS_STATISTICS",
        "OECD_DATA",
        "ECB_DATA",
        "SEC_EDGAR",
        "ESEF_FILINGS",
    }
    assert len(manifest["files"][0]["sha256"]) == 64
    # L'adresse de contact ne part que vers la SEC, qui l'exige : les autres ne la voient pas
    sec = [request for request in received if request.url.host == "data.sec.gov"]
    others = [request for request in received if request.url.host != "data.sec.gov"]
    assert {request.headers["User-Agent"] for request in sec} == {f"{USER_AGENT} {SEC_CONTACT}"}
    assert all(request.headers["User-Agent"] == USER_AGENT for request in others)


def test_prices_only_skips_macro_data_and_company_accounts(tmp_path: Path) -> None:
    client, _ = serve({})
    downloader = HistoryDownloader(client, tmp_path, pause=lambda _: None, sec_contact=SEC_CONTACT)

    files = downloader.download_all({"KO": "KO"}, SINCE, TODAY, prices_only=True)

    assert [file.path for file in files] == [
        yahoo_file("KO"),
        treasury_file(2025),
        treasury_file(2026),
        ECB_FILE,
        BUNDESBANK_FILE,
    ]


def test_without_a_contact_address_the_sec_is_not_asked(tmp_path: Path) -> None:
    client, received = serve({})
    downloader = HistoryDownloader(client, tmp_path, pause=lambda _: None)

    files = downloader.download_all({}, SINCE, TODAY)

    # La SEC exige une adresse de contact (« Fair Access ») : sans elle, aucune requête
    assert all(request.url.host != "data.sec.gov" for request in received)
    sec_companies = [c.symbol for c in COMPANY_FILINGS if c.source == SEC_SOURCE]
    assert downloader.skipped_sec == sec_companies
    assert "fundamentals/esef-AIR.json" in [file.path for file in files]


def test_the_requested_periods_follow_the_dates(tmp_path: Path) -> None:
    client, received = serve({})

    HistoryDownloader(client, tmp_path, pause=lambda _: None).download_all(
        {"KO": "KO"}, SINCE, TODAY
    )

    yahoo, treasury_2025, _, ecb, bundesbank, bis_policy_rates, *_ = received
    # 01/01/2025 00:00 UTC = 1735689600 ; 27/10/2026 00:00 UTC = 1793059200
    assert yahoo.url.params["period1"] == "1735689600"
    assert yahoo.url.params["period2"] == "1793059200"
    assert yahoo.url.params["interval"] == "1d"
    assert treasury_2025.url.params["field_tdr_date_value"] == "2025"
    assert ecb.url.params["startPeriod"] == "2025-01-01"
    assert ecb.url.params["detail"] == "dataonly"
    assert "SR_10Y" in ecb.url.path
    # Bundesbank : toutes les maturités en un seul CSV « long », demandé par l'en-tête Accept
    assert bundesbank.url.params["startPeriod"] == "2025-01-01"
    assert "R01XX+R02XX" in bundesbank.url.path
    assert bundesbank.headers["Accept"] == "text/csv"
    # Une année : convient aux séries mensuelles comme trimestrielles (macro_sources.py)
    assert bis_policy_rates.url.params["startPeriod"] == "2025"
    assert bis_policy_rates.url.params["format"] == "csv"
    assert "WS_CBPOL" in bis_policy_rates.url.path


def test_a_busy_server_is_tried_again_after_a_longer_pause(tmp_path: Path) -> None:
    client, received = serve({"query1.finance.yahoo.com": [429, 503]})
    pauses: list[float] = []

    HistoryDownloader(client, tmp_path, pause=pauses.append).download_all(
        {"KO": "KO"}, date(2026, 1, 1), TODAY
    )

    assert [request.url.host for request in received[:3]] == ["query1.finance.yahoo.com"] * 3
    assert pauses[:3] == [0.5, 1.0, 1.5]
    assert (tmp_path / yahoo_file("KO")).exists()


def test_a_server_that_keeps_refusing_stops_the_download(tmp_path: Path) -> None:
    client, _ = serve({"query1.finance.yahoo.com": [429, 429, 429]})

    with pytest.raises(httpx2.HTTPStatusError):
        HistoryDownloader(client, tmp_path, pause=lambda _: None).download_all(
            {"KO": "KO"}, date(2026, 1, 1), TODAY
        )


def test_a_missing_page_is_not_tried_again(tmp_path: Path) -> None:
    client, received = serve({"query1.finance.yahoo.com": [404]})

    with pytest.raises(httpx2.HTTPStatusError):
        HistoryDownloader(client, tmp_path, pause=lambda _: None).download_all(
            {"ZZZ": "ZZZ"}, date(2026, 1, 1), TODAY
        )
    assert len(received) == 1


def test_company_reports_come_from_the_sec_and_from_the_latest_esef_filing(tmp_path: Path) -> None:
    client, received = serve({})

    HistoryDownloader(client, tmp_path, pause=lambda _: None, sec_contact=SEC_CONTACT).download_all(
        {}, SINCE, TODAY
    )

    paths = [(request.url.host, request.url.path) for request in received]
    assert ("data.sec.gov", "/api/xbrl/companyfacts/CIK0000021344.json") in paths
    [listing] = [r for r in received if r.url.params.get("filter[entity.identifier]") == AIRBUS]
    # Sans tri, l'API rendait les dépôts les plus anciens : le rapport 2025 manquait (constaté)
    assert listing.url.params["sort"] == "-date_added"
    assert ("filings.xbrl.org", f"/{AIRBUS}/2025-12-31/report.json") in paths
    assert (tmp_path / "fundamentals" / "esef-AIR.json").read_text() == (
        f"contenu de /{AIRBUS}/2025-12-31/report.json"
    )
