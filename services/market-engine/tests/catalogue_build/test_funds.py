"""Les ETF du catalogue (EXT-244) : une ligne par fonds, au dernier cours d'une séance finie."""

import json
from datetime import UTC, date, datetime
from pathlib import Path

import pytest

from app.services.catalogue_build.funds import FUNDS, fund_row

FUNDS_FILE = Path(__file__).parents[2] / "alembic" / "data" / "etf.json"


def chart(*bars: tuple[date, float | None]) -> dict[str, object]:
    stamps = [
        int(datetime(d.year, d.month, d.day, 14, 30, tzinfo=UTC).timestamp()) for d, _ in bars
    ]
    quote = {"close": [close for _, close in bars], "volume": [1000 for _ in bars]}
    return {
        "chart": {
            "result": [
                {"meta": {"currency": "USD"}, "timestamp": stamps, "indicators": {"quote": [quote]}}
            ]
        }
    }


def test_the_session_in_progress_never_gives_the_starting_price() -> None:
    document = chart((date(2026, 12, 21), 677.99), (date(2026, 12, 23), 675.8))

    row = fund_row(FUNDS[0], document, date(2026, 12, 23))

    assert row["referencePrice"] == "677.990000"
    assert row["referencePriceAsOf"] == "2026-12-21"
    assert row["attributes"]["isEtf"] is True


def test_a_fund_without_a_price_stops_the_build() -> None:
    with pytest.raises(ValueError, match="aucun cours"):
        fund_row(FUNDS[0], None, date(2026, 12, 23))


def test_the_written_file_holds_every_fund() -> None:
    written = json.loads(FUNDS_FILE.read_text(encoding="utf-8"))["funds"]

    assert [fund["symbol"] for fund in written] == [fund.symbol for fund in FUNDS]
