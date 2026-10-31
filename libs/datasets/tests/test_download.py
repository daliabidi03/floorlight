import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path

import httpx2
import pytest

from floorlight_datasets.download import (
    MAX_ATTEMPTS,
    USER_AGENT,
    ChecksumMismatchError,
    Downloader,
)

RETRIEVED_AT = datetime(2026, 10, 31, 9, 30, tzinfo=UTC)
CONTENT = b"date,rate\n2026-10-30,4.12\n"


def downloader(handler: httpx2.MockTransport, folder: Path, pauses: list[float]) -> Downloader:
    client = httpx2.Client(transport=handler, headers={"User-Agent": USER_AGENT})
    return Downloader(client, folder, pause=pauses.append, now=lambda: RETRIEVED_AT)


def test_writes_the_file_and_its_manifest_entry(tmp_path: Path) -> None:
    seen: list[httpx2.Request] = []

    def answer(request: httpx2.Request) -> httpx2.Response:
        seen.append(request)
        return httpx2.Response(200, content=CONTENT)

    loader = downloader(httpx2.MockTransport(answer), tmp_path, [])

    loader.fetch(
        "rates/h15.csv",
        "https://example.org/h15.csv",
        source="Réserve fédérale, H.15",
        licence="domaine public",
        parameters={"from": "1962-01-02"},
    )
    manifest = json.loads(loader.write_manifest().read_text())

    assert (tmp_path / "rates/h15.csv").read_bytes() == CONTENT
    assert not (tmp_path / "rates/h15.csv.part").exists()
    assert seen[0].url.params["from"] == "1962-01-02"
    # Le projet se présente, sans aucune adresse personnelle
    assert seen[0].headers["User-Agent"] == USER_AGENT
    assert "@" not in USER_AGENT
    assert manifest == {
        "retrievedAt": "2026-10-31T09:30:00Z",
        "files": [
            {
                "path": "rates/h15.csv",
                "url": "https://example.org/h15.csv?from=1962-01-02",
                "source": "Réserve fédérale, H.15",
                "licence": "domaine public",
                "bytes": len(CONTENT),
                "sha256": hashlib.sha256(CONTENT).hexdigest(),
                "retrievedAt": "2026-10-31T09:30:00Z",
            }
        ],
    }


def test_the_manifest_keeps_the_requested_address_not_the_redirection(tmp_path: Path) -> None:
    def answer(request: httpx2.Request) -> httpx2.Response:
        if request.url.host == "example.org":
            return httpx2.Response(
                302, headers={"Location": "https://cdn.example.net/x?Signature=s"}
            )
        return httpx2.Response(200, content=CONTENT)

    client = httpx2.Client(transport=httpx2.MockTransport(answer), follow_redirects=True)
    loader = Downloader(client, tmp_path, pause=lambda _: None, now=lambda: RETRIEVED_AT)

    loader.fetch("a.zip", "https://example.org/a.zip", source="s", licence="l")

    assert loader.files[0].url == "https://example.org/a.zip"


def test_retries_a_busy_server_then_succeeds(tmp_path: Path) -> None:
    statuses = iter([429, 503, 200])
    pauses: list[float] = []
    loader = downloader(
        httpx2.MockTransport(lambda _: httpx2.Response(next(statuses), content=CONTENT)),
        tmp_path,
        pauses,
    )

    loader.fetch("a.csv", "https://example.org/a.csv", source="s", licence="l")

    # Attente doublée à chaque essai : 2 s puis 4 s
    assert pauses == [2.0, 4.0]


def test_gives_up_after_the_last_attempt(tmp_path: Path) -> None:
    calls: list[int] = []

    def busy(_: httpx2.Request) -> httpx2.Response:
        calls.append(1)
        return httpx2.Response(503)

    loader = downloader(httpx2.MockTransport(busy), tmp_path, [])

    with pytest.raises(httpx2.HTTPStatusError):
        loader.fetch("a.csv", "https://example.org/a.csv", source="s", licence="l")
    assert len(calls) == MAX_ATTEMPTS
    assert not (tmp_path / "a.csv").exists()


def test_does_not_retry_a_missing_file(tmp_path: Path) -> None:
    calls: list[int] = []

    def missing(_: httpx2.Request) -> httpx2.Response:
        calls.append(1)
        return httpx2.Response(404)

    loader = downloader(httpx2.MockTransport(missing), tmp_path, [])

    with pytest.raises(httpx2.HTTPStatusError):
        loader.fetch("a.csv", "https://example.org/a.csv", source="s", licence="l")
    assert len(calls) == 1


def test_refuses_a_file_whose_checksum_differs(tmp_path: Path) -> None:
    loader = downloader(
        httpx2.MockTransport(lambda _: httpx2.Response(200, content=b"autre chose")),
        tmp_path,
        [],
    )

    with pytest.raises(ChecksumMismatchError):
        loader.fetch(
            "a.zip",
            "https://example.org/a.zip",
            source="s",
            licence="l",
            expected_sha256=hashlib.sha256(CONTENT).hexdigest(),
        )
    assert not (tmp_path / "a.zip").exists()
    assert loader.files == []
