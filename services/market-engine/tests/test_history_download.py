"""Téléchargement de l'historique réel, avec un faux serveur HTTP (aucun accès au réseau)."""

import json
from datetime import UTC, date, datetime
from pathlib import Path

import httpx2
import pytest

from app.services.history_download import (
    ECB_FILE,
    MANIFEST,
    USER_AGENT,
    HistoryDownloader,
    treasury_file,
    yahoo_file,
)
from app.services.macro_sources import MACRO_DATASETS

TODAY = date(2026, 10, 27)
SINCE = date(2025, 1, 1)


def serve(responses: dict[str, list[int]]) -> tuple[httpx2.Client, list[httpx2.Request]]:
    """Faux serveur : pour chaque hôte, la suite des codes HTTP à rendre (200 ensuite)."""
    received: list[httpx2.Request] = []

    def handler(request: httpx2.Request) -> httpx2.Response:
        received.append(request)
        statuses = responses.get(request.url.host, [])
        status = statuses.pop(0) if statuses else 200
        return httpx2.Response(status, content=f"contenu de {request.url.path}".encode())

    client = httpx2.Client(
        transport=httpx2.MockTransport(handler), headers={"User-Agent": USER_AGENT}
    )
    return client, received


def test_every_file_is_written_with_its_source_and_fingerprint(tmp_path: Path) -> None:
    client, received = serve({})
    downloader = HistoryDownloader(client, tmp_path, pause=lambda _: None)

    files = downloader.download_all({"KO": "KO", "TTE": "TTE.PA"}, SINCE, TODAY)
    downloader.write_manifest(datetime(2026, 10, 27, 22, 58, tzinfo=UTC))

    assert [file.path for file in files] == [
        yahoo_file("KO"),
        yahoo_file("TTE"),
        treasury_file(2025),
        treasury_file(2026),
        ECB_FILE,
        *(dataset.file for dataset in MACRO_DATASETS),
    ]
    assert (tmp_path / "yahoo" / "TTE.json").read_text() == "contenu de /v8/finance/chart/TTE.PA"
    manifest = json.loads((tmp_path / MANIFEST).read_text())
    assert manifest["retrievedAt"] == "2026-10-27T22:58:00Z"
    assert manifest["files"][0]["source"] == "YAHOO_FINANCE"
    assert manifest["files"][2]["source"] == "US_TREASURY"
    assert manifest["files"][4]["source"] == "ECB_YIELD_CURVE"
    assert {file["source"] for file in manifest["files"][5:]} == {
        "BIS_STATISTICS",
        "OECD_DATA",
        "ECB_DATA",
    }
    assert len(manifest["files"][0]["sha256"]) == 64
    assert all(request.headers["User-Agent"] == USER_AGENT for request in received)


def test_the_requested_periods_follow_the_dates(tmp_path: Path) -> None:
    client, received = serve({})

    HistoryDownloader(client, tmp_path, pause=lambda _: None).download_all(
        {"KO": "KO"}, SINCE, TODAY
    )

    yahoo, treasury_2025, _, ecb, bis_policy_rates, *_ = received
    # 01/01/2025 00:00 UTC = 1735689600 ; 27/10/2026 00:00 UTC = 1793059200
    assert yahoo.url.params["period1"] == "1735689600"
    assert yahoo.url.params["period2"] == "1793059200"
    assert yahoo.url.params["interval"] == "1d"
    assert treasury_2025.url.params["field_tdr_date_value"] == "2025"
    assert ecb.url.params["startPeriod"] == "2025-01-01"
    assert ecb.url.params["detail"] == "dataonly"
    assert "SR_10Y" in ecb.url.path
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
