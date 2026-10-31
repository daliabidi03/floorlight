import json
from datetime import UTC, date, datetime
from pathlib import Path

import httpx2
import pytest

from floorlight_datasets.download import Downloader
from floorlight_datasets.sources import bct_supervision, eba, fdic
from tests.checks import check_named, failed_names

TODAY = date(2026, 10, 31)
COMPLETENESS = "trimestres complets (lignes reçues = lignes annoncées)"
FINANCIAL_HEADER = ",".join(f'"{field}"' for field in fdic.FINANCIAL_FIELDS) + "\n"


def test_quarter_ends_stop_at_today() -> None:
    assert fdic.quarter_ends(date(2025, 12, 31), date(2026, 9, 29)) == [
        date(2025, 12, 31),
        date(2026, 3, 31),
        date(2026, 6, 30),
    ]


def bank_row(cert: int, day: str, total_assets: int) -> str:
    ratios = ",".join(["1.5"] * len(fdic.RATIO_COLUMNS))
    return f'{cert},"{day}","BANK {cert}",{total_assets},1,1,1,1,{ratios}\n'


def write_quarter(folder: Path, day: str, announced: int, rows: list[str]) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{day}-count.json").write_text(json.dumps({"meta": {"total": announced}}))
    (folder / f"{day}-p1.csv").write_text(FINANCIAL_HEADER + "".join(rows))


def write_failures(raw: Path) -> None:
    header = ",".join(f'"{field}"' for field in fdic.FAILURE_FIELDS) + "\n"
    (raw / "failures.csv").write_text(
        header + '"1",,"FON DU LAC STATE BANK","5/28/1934","FAILURE",,374,238\n'
    )


def test_bank_quarters_are_complete_and_in_thousands_of_dollars(tmp_path: Path) -> None:
    financials = tmp_path / "financials"
    # JPMorgan Chase Bank : 3 500 milliards de dollars, soit 3,5e9 milliers
    write_quarter(
        financials,
        "20251231",
        2,
        [bank_row(628, "20251231", 3_500_000_000), bank_row(10002, "20251231", 167_895)],
    )
    write_quarter(financials, "20260331", 1, [bank_row(628, "20260331", 3_600_000_000)])
    write_failures(tmp_path)

    quarters, failures = fdic.prepare(tmp_path, TODAY)

    assert not quarters.report.has_blocking_failure
    assert list(quarters.frame["cert"]) == [628, 10002, 628]
    assert not failures.report.has_blocking_failure
    assert failures.frame["failure_date"].iloc[0] == datetime(1934, 5, 28)


def test_a_missing_page_is_a_blocking_failure(tmp_path: Path) -> None:
    write_quarter(
        tmp_path / "financials", "20251231", 3, [bank_row(628, "20251231", 3_500_000_000)]
    )
    write_failures(tmp_path)

    quarters, _ = fdic.prepare(tmp_path, TODAY)

    assert not check_named(quarters.report, COMPLETENESS).is_passed
    assert quarters.report.has_blocking_failure


def test_amounts_in_dollars_instead_of_thousands_are_refused(tmp_path: Path) -> None:
    write_quarter(
        tmp_path / "financials", "20251231", 1, [bank_row(628, "20251231", 3_500_000_000_000)]
    )
    write_failures(tmp_path)

    quarters, _ = fdic.prepare(tmp_path, TODAY)

    assert failed_names(quarters.report) == ["unité : plus grand bilan, en milliers de USD"]


def test_eba_total_assets_confirm_millions_of_euros(tmp_path: Path) -> None:
    transparency = tmp_path / "transparency-2025"
    stress_test = tmp_path / "stress-test-2025"
    transparency.mkdir()
    stress_test.mkdir()
    dimensions = '"ASSETS_FV","ASSETS_Stages","Exposure","Financial_instruments"'
    (transparency / "tr_oth.csv").write_text(
        f'"LEI_Code","NSA","Period","Item","Label",{dimensions},"Amount"\n'
        '"R0MUWSFPU8MPRO8K5P83","FR","202506","2521010","Total Assets","0","0","0","0","2573934"\n'
        '"R0MUWSFPU8MPRO8K5P83","FR","202506","2520101","OWN FUNDS","0","0","0","0",""\n'
    )
    (transparency / "tr_mrk.csv").write_text(
        '"LEI_Code","NSA","Period","Item","Label","Portfolio","MKT_Modprod","Mkt_risk","Amount"\n'
        '"R0MUWSFPU8MPRO8K5P83","FR","202506","2520401","TOTAL","1","0","0","2226.17"\n'
    )
    (stress_test / "TRA_OTH.csv").write_text(
        '"Country_code","LEI_Code","Bank_name","Period","Item","Scenario","Fact_char","Amount"\n'
        '"FR","R0MUWSFPU8MPRO8K5P83","BNP Paribas","202412","2536021","1","","2432823"\n'
        '"FR","R0MUWSFPU8MPRO8K5P83","BNP Paribas","202712","2531001","3","","7540.5"\n'
    )

    other, market, stress = eba.prepare(tmp_path, TODAY)

    # Un montant non déclaré sur deux : signalé, sans bloquer
    assert failed_names(other.report) == ["montants non déclarés"]
    assert not other.report.has_blocking_failure
    assert not market.report.has_blocking_failure
    assert not stress.report.has_blocking_failure


def bct_downloader(folder: Path, missing_years: set[int]) -> Downloader:
    def answer(request: httpx2.Request) -> httpx2.Response:
        year = int(request.url.path.rsplit("_", 1)[1].removesuffix(".pdf"))
        if year in missing_years:
            return httpx2.Response(404)
        return httpx2.Response(200, content=b"%PDF-1.7 rapport")

    client = httpx2.Client(transport=httpx2.MockTransport(answer))
    return Downloader(
        client, folder, pause=lambda _: None, now=lambda: datetime(2013, 6, 1, tzinfo=UTC)
    )


def test_bct_tolerates_only_the_latest_report_being_unpublished(tmp_path: Path) -> None:
    bct_supervision.download(bct_downloader(tmp_path, missing_years={2012}))

    assert sorted(path.name for path in tmp_path.iterdir()) == ["rapport-supervision-2011.pdf"]
    with pytest.raises(httpx2.HTTPStatusError):
        bct_supervision.download(bct_downloader(tmp_path, missing_years={2011}))


def test_bct_reports_must_be_consecutive_pdf_files(tmp_path: Path) -> None:
    (tmp_path / "rapport-supervision-2011.pdf").write_bytes(b"%PDF-" + bytes(600_000))
    (tmp_path / "rapport-supervision-2013.pdf").write_bytes(b"<html>" + bytes(600_000))

    [table] = bct_supervision.prepare(tmp_path, TODAY)

    assert failed_names(table.report) == ["fichier PDF", "années consécutives depuis 2011"]
