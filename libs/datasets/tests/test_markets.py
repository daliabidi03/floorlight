from datetime import date
from pathlib import Path

import pandas as pd

from floorlight_datasets.sources import ecb_exr, fed_h15
from tests.checks import check_named, failed_names

TODAY = date(2026, 10, 31)
H15_HEADER = (
    '"Series Description","1-month","10-year"\n'
    '"Unit:","{unit}","Percent:_Per_Year"\n'
    '"Multiplier:","1","1"\n'
    '"Currency:","NA","NA"\n'
    '"Unique Identifier:","H15/H15/RIFLGFCM01_N.B","H15/H15/RIFLGFCY10_N.B"\n'
    '"Time Period","RIFLGFCM01_N.B","RIFLGFCY10_N.B"\n'
)


def write_h15(folder: Path, rows: str, unit: str = "Percent:_Per_Year") -> None:
    (folder / fed_h15.RAW_FILE).write_text(H15_HEADER.format(unit=unit) + rows)


def test_h15_becomes_one_row_per_series_and_day_without_holidays(tmp_path: Path) -> None:
    write_h15(tmp_path, "2026-10-28,4.07,4.98\n2026-10-29,ND,ND\n2026-10-30,4.06,\n")

    [table] = fed_h15.prepare(tmp_path, TODAY)

    assert table.frame[["series", "rate_percent", "maturity_months"]].values.tolist() == [
        ["RIFLGFCM01_N.B", 4.07, 1],
        ["RIFLGFCM01_N.B", 4.06, 1],
        ["RIFLGFCY10_N.B", 4.98, 120],
    ]
    assert not table.report.has_blocking_failure
    # Le jour férié et la valeur absente sont comptés, puis retirés
    missing = "jours sans cotation (ND) et séries pas encore créées"
    assert check_named(table.report, missing).detail == "rate_percent 50.00%"


def test_h15_refuses_another_unit(tmp_path: Path) -> None:
    write_h15(tmp_path, "2026-10-28,4.07,4.98\n", unit="Basis_Points")

    [table] = fed_h15.prepare(tmp_path, TODAY)

    assert failed_names(table.report) == ["unité"]
    assert table.report.has_blocking_failure


def test_h15_refuses_a_future_date(tmp_path: Path) -> None:
    write_h15(tmp_path, "2026-10-28,4.07,4.98\n2026-11-02,4.05,4.97\n")

    [table] = fed_h15.prepare(tmp_path, TODAY)

    assert failed_names(table.report) == ["dates de date"]


def test_ecb_rates_are_units_of_currency_per_euro(tmp_path: Path) -> None:
    (tmp_path / ecb_exr.RAW_FILE).write_text(
        "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE\n"
        "EXR.D.USD.EUR.SP00.A,D,USD,EUR,SP00,A,2026-10-29,1.0832\n"
        "EXR.D.USD.EUR.SP00.A,D,USD,EUR,SP00,A,2026-10-30,1.0851\n"
        "EXR.D.MAD.EUR.SP00.A,D,MAD,EUR,SP00,A,2026-10-30,10.873\n"
        "EXR.D.MAD.EUR.SP00.A,D,MAD,EUR,SP00,A,2026-10-30,10.873\n"
    )

    [table] = ecb_exr.prepare(tmp_path, TODAY)

    assert list(table.frame.columns) == ["currency", "date", "units_per_euro"]
    assert failed_names(table.report) == ["doublons de (currency, date)"]


def test_ecb_holidays_without_a_rate_are_counted_then_removed(tmp_path: Path) -> None:
    business_days = pd.bdate_range("2012-03-01", "2012-05-31")
    rows = "".join(
        f"EXR.D.USD.EUR.SP00.A,D,USD,EUR,SP00,A,{day:%Y-%m-%d},"
        + ("" if day == pd.Timestamp("2012-05-01") else "1.3214")
        + "\n"
        for day in business_days
    )
    (tmp_path / ecb_exr.RAW_FILE).write_text(
        "KEY,FREQ,CURRENCY,CURRENCY_DENOM,EXR_TYPE,EXR_SUFFIX,TIME_PERIOD,OBS_VALUE\n" + rows
    )

    [table] = ecb_exr.prepare(tmp_path, TODAY)

    assert table.report.rows == len(table.frame) == len(business_days) - 1
    assert pd.Timestamp("2012-05-01") not in set(table.frame["date"])
    assert check_named(table.report, "jours sans cours (fériés)").detail == "units_per_euro 1.52%"
    assert not table.report.has_blocking_failure
