"""Données trimestrielles des banques américaines assurées par la FDIC (BankFind Suite) et liste
des faillites depuis 1934. Œuvre du gouvernement fédéral des États-Unis : domaine public.
"""

import json
import math
from datetime import date
from pathlib import Path

import pandas as pd

from floorlight_datasets.dataset import Dataset, Table
from floorlight_datasets.download import Downloader
from floorlight_datasets.quality import (
    QualityReport,
    Severity,
    allowed_values,
    dates,
    duplicates,
    magnitude,
    missing_values,
    rule,
    value_range,
)

SOURCE = "Federal Deposit Insurance Corporation, BankFind Suite API (api.fdic.gov)"
LICENCE = "domaine public (gouvernement fédéral des États-Unis), source citée"
FINANCIALS_URL = "https://api.fdic.gov/banks/financials"
FAILURES_URL = "https://api.fdic.gov/banks/failures"
FIRST_QUARTER_END = date(2000, 3, 31)
PAGE_SIZE = 10_000
# Politesse envers l'API (limite annoncée : 20 requêtes)
PAUSE_SECONDS = 0.25
# Montants en milliers de dollars ; ratios en %, annualisés pour ROA, ROE et pertes nettes
FINANCIAL_FIELDS = {
    "CERT": "cert",
    "REPDTE": "report_date",
    "NAMEFULL": "name",
    "ASSET": "total_assets_thousand_usd",
    "DEP": "deposits_thousand_usd",
    "LNLSNET": "net_loans_thousand_usd",
    "EQ": "equity_thousand_usd",
    "NETINC": "net_income_ytd_thousand_usd",
    "ROA": "roa_percent",
    "ROE": "roe_percent",
    "RBC1AAJ": "tier1_leverage_ratio_percent",
    "RBCRWAJ": "total_capital_ratio_percent",
    "NCLNLSR": "noncurrent_loans_ratio_percent",
    "NTLNLSR": "net_charge_offs_ratio_percent",
    "LNATRESR": "loan_loss_reserve_ratio_percent",
    "EEFFR": "efficiency_ratio_percent",
}
RATIO_COLUMNS = [name for name in FINANCIAL_FIELDS.values() if name.endswith("_percent")]
FAILURE_FIELDS = {
    "ID": "failure_id",
    "CERT": "cert",
    "NAME": "name",
    "FAILDATE": "failure_date",
    "RESTYPE": "resolution_type",
    "COST": "estimated_loss_thousand_usd",
    "QBFASSET": "total_assets_thousand_usd",
    "QBFDEP": "total_deposits_thousand_usd",
}
QUARTER_ENDS = {"03-31", "06-30", "09-30", "12-31"}
FIRST_FAILURE = "1934-01-01"
RESOLUTION_TYPES = ("FAILURE", "ASSISTANCE")
# Unité vérifiée sur la plus grande banque : entre 1 000 et 10 000 milliards de dollars, en milliers
LARGEST_BANK_THOUSAND_USD = (1e9, 1e10)


def download(downloader: Downloader) -> None:
    for quarter_end in quarter_ends(FIRST_QUARTER_END, downloader.now().date()):
        _download_quarter(downloader, quarter_end)
    downloader.fetch(
        "failures.csv",
        FAILURES_URL,
        source=SOURCE,
        licence=LICENCE,
        parameters={
            "fields": ",".join(FAILURE_FIELDS),
            "sort_by": "FAILDATE",
            "sort_order": "ASC",
            "limit": PAGE_SIZE,
            "format": "csv",
        },
    )


def quarter_ends(first: date, today: date) -> list[date]:
    """Les fins de trimestre de `first` à `today` inclus."""
    ends: list[date] = []
    year, quarter = first.year, (first.month - 1) // 3
    while True:
        month = 3 * (quarter + 1)
        end = date(year, month, 31 if month in (3, 12) else 30)
        if end > today:
            return ends
        ends.append(end)
        year, quarter = (year + 1, 0) if quarter == 3 else (year, quarter + 1)


def _download_quarter(downloader: Downloader, quarter_end: date) -> None:
    """Nombre de banques annoncé, puis les pages triées par numéro FDIC (unique par trimestre)."""
    day = quarter_end.strftime("%Y%m%d")
    count = downloader.fetch(
        f"financials/{day}-count.json",
        FINANCIALS_URL,
        source=SOURCE,
        licence=LICENCE,
        parameters={"filters": f"REPDTE:{day}", "fields": "CERT", "limit": 1, "format": "json"},
    )
    total = int(json.loads(count)["meta"]["total"])
    for page in range(math.ceil(total / PAGE_SIZE)):
        downloader.pause(PAUSE_SECONDS)
        downloader.fetch(
            f"financials/{day}-p{page + 1}.csv",
            FINANCIALS_URL,
            source=SOURCE,
            licence=LICENCE,
            parameters={
                "filters": f"REPDTE:{day}",
                "fields": ",".join(FINANCIAL_FIELDS),
                "sort_by": "CERT",
                "sort_order": "ASC",
                "limit": PAGE_SIZE,
                "offset": page * PAGE_SIZE,
                "format": "csv",
            },
        )
    downloader.pause(PAUSE_SECONDS)


def prepare(raw: Path, today: date) -> list[Table]:
    return [_bank_quarters(raw / "financials", today), _failures(raw / "failures.csv", today)]


def _bank_quarters(folder: Path, today: date) -> Table:
    announced = _announced_counts(folder)
    pages = sorted(folder.glob("*-p*.csv"))
    source = pd.concat([pd.read_csv(page, dtype={"REPDTE": str}) for page in pages])
    frame = source.rename(columns=FINANCIAL_FIELDS)[list(FINANCIAL_FIELDS.values())]
    frame["report_date"] = pd.to_datetime(frame["report_date"], format="%Y%m%d")
    frame = frame.reset_index(drop=True)
    report = QualityReport(dataset="fdic-bank-quarters", rows=len(frame))
    report.add(missing_values(frame, ["cert", "report_date", "total_assets_thousand_usd"]))
    # ROE non calculé si les bénéfices non distribués sont négatifs ; ratios des banques
    # sans prêts non définis
    report.add(
        missing_values(
            frame,
            RATIO_COLUMNS,
            allowed_share=0.25,
            severity=Severity.WARNING,
            name="ratios non calculés",
        )
    )
    report.add(duplicates(frame, ["cert", "report_date"]))
    report.add(
        dates(frame, "report_date", first=FIRST_QUARTER_END.isoformat(), last=today.isoformat())
    )
    report.add(
        rule(
            frame, "fin de trimestre", frame["report_date"].dt.strftime("%m-%d").isin(QUARTER_ENDS)
        )
    )
    received = frame.groupby(frame["report_date"].dt.strftime("%Y%m%d")).size()
    expected = pd.Series(announced).reindex(received.index)
    report.add(
        rule(
            pd.DataFrame({"quarter": received.index}),
            "trimestres complets (lignes reçues = lignes annoncées)",
            pd.Series((received == expected).to_numpy()),
        )
    )
    report.add(value_range(frame, "total_assets_thousand_usd", minimum=0))
    largest = float(frame["total_assets_thousand_usd"].max())
    low, high = LARGEST_BANK_THOUSAND_USD
    report.add(
        magnitude(
            "unité : plus grand bilan, en milliers de USD", largest, minimum=low, maximum=high
        )
    )
    return Table("bank_quarters", frame, report)


def _announced_counts(folder: Path) -> dict[str, int]:
    counts: dict[str, int] = {}
    for path in folder.glob("*-count.json"):
        total = int(json.loads(path.read_text())["meta"]["total"])
        if total > 0:
            counts[path.name.removesuffix("-count.json")] = total
    return counts


def _failures(path: Path, today: date) -> Table:
    frame = pd.read_csv(path).rename(columns=FAILURE_FIELDS)[list(FAILURE_FIELDS.values())]
    frame["failure_date"] = pd.to_datetime(frame["failure_date"], format="%m/%d/%Y")
    report = QualityReport(dataset="fdic-failures", rows=len(frame))
    report.add(missing_values(frame, ["failure_id", "name", "failure_date", "resolution_type"]))
    # Numéro FDIC absent pour une partie des faillites anciennes
    report.add(
        missing_values(
            frame,
            ["cert"],
            allowed_share=0.5,
            severity=Severity.WARNING,
            name="numéro FDIC absent (faillites anciennes)",
        )
    )
    report.add(duplicates(frame, ["failure_id"]))
    report.add(dates(frame, "failure_date", first=FIRST_FAILURE, last=today.isoformat()))
    report.add(allowed_values(frame, "resolution_type", RESOLUTION_TYPES))
    return Table("failures", frame, report)


DATASET = Dataset("fdic", "risk-lab/banking/fdic", download, prepare)
