import json
from pathlib import Path

import pandas as pd

from floorlight_datasets.quality import (
    QualityReport,
    Severity,
    allowed_values,
    dates,
    duplicates,
    missing_values,
    row_count,
    value_range,
    write_reports,
)


def rates() -> pd.DataFrame:
    return pd.DataFrame(
        {
            "series": ["DGS10", "DGS10", "DGS10", "DGS2", "DGS2"],
            "date": ["2026-10-27", "2026-10-28", "2026-10-29", "2026-10-27", "2026-10-28"],
            "rate": [4.10, None, 4.15, 3.55, 3.60],
        }
    )


def test_missing_values_compares_each_column_with_the_allowed_share() -> None:
    frame = rates()

    strict = missing_values(frame, ["date", "rate"])
    tolerant = missing_values(frame, ["date", "rate"], allowed_share=0.25)

    assert not strict.is_passed
    assert strict.detail == "rate 20.00%"
    assert tolerant.is_passed


def test_duplicates_counts_repeated_keys() -> None:
    frame = pd.concat([rates(), rates().iloc[[0]]])

    check = duplicates(frame, ["series", "date"])

    assert not check.is_passed
    assert check.detail == "1 ligne(s) en double"
    assert duplicates(rates(), ["series", "date"]).is_passed


def test_dates_must_be_readable_bounded_and_increasing_in_each_series() -> None:
    frame = rates()

    assert dates(frame, "date", first="2000-01-01", last="2026-10-31", group=["series"]).is_passed
    # Sans regrouper, la deuxième série recommence : le désordre est vu
    assert not dates(frame, "date", first="2000-01-01", last="2026-10-31").is_passed
    # Une date future (fuite d'information possible) est hors bornes
    assert not dates(
        frame, "date", first="2000-01-01", last="2026-10-28", group=["series"]
    ).is_passed


def test_dates_reports_unreadable_values() -> None:
    frame = pd.DataFrame({"date": ["2026-10-27", "pas une date"]})

    check = dates(frame, "date", first="2000-01-01", last="2026-10-31")

    assert not check.is_passed
    assert "1 illisible(s)" in check.detail


def test_value_range_detects_a_wrong_unit() -> None:
    # Un taux écrit 412 au lieu de 4,12 % : erreur d'unité
    frame = pd.DataFrame({"rate": [4.12, 412.0, -0.5]})

    check = value_range(frame, "rate", minimum=-5, maximum=25)

    assert not check.is_passed
    assert check.detail == "de -0.5 à 412 ; 0 sous -5 ; 1 au-dessus de 25"
    assert value_range(frame, "rate", minimum=0).detail == "de -0.5 à 412 ; 1 sous 0"


def test_allowed_values_lists_unexpected_labels() -> None:
    frame = pd.DataFrame({"label": ["positive", "neutral", "negativ", None]})

    check = allowed_values(frame, "label", ["positive", "neutral", "negative"])

    assert not check.is_passed
    assert check.detail == "inattendues : negativ"


def test_row_count_only_warns_by_default() -> None:
    check = row_count(rates(), expected=4)

    assert not check.is_passed
    assert check.severity is Severity.WARNING
    assert check.detail == "5 lignes, 4 annoncées (+1)"


def test_a_report_is_blocked_only_by_a_failed_blocking_check(tmp_path: Path) -> None:
    report = QualityReport(dataset="h15", rows=5)
    report.add(row_count(rates(), expected=4))
    assert not report.has_blocking_failure

    report.add(missing_values(rates(), ["rate"]))
    write_reports([report], tmp_path / "quality.json")
    written = json.loads((tmp_path / "quality.json").read_text())

    assert report.has_blocking_failure
    assert written[0]["hasBlockingFailure"] is True
    assert [check["name"] for check in written[0]["checks"]] == [
        "nombre de lignes",
        "valeurs manquantes",
    ]
