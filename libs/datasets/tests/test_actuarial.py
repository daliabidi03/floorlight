from datetime import date
from pathlib import Path

import pandas as pd

from floorlight_datasets.sources import cas_schedule_p, fremtpl2
from tests.checks import check_named, failed_names

TODAY = date(2026, 10, 31)
TRIANGLE_COLUMNS = (
    "GRCODE,GRNAME,AccidentYear,DevelopmentYear,DevelopmentLag,IncurredLosses,CumPaidLoss,"
    "BulkLoss,EarnedPremDIR,EarnedPremCeded,EarnedPremNet,Single,PostedReserves2007\n"
)


def write_triangles(raw: Path, development_year_shift: int = 0) -> None:
    """Un assureur par branche, 10 survenances et 10 délais ; State Farm pour l'automobile."""
    for line in cas_schedule_p.LINE_FILES:
        rows = [
            f"1,Insurer,{year},{year + lag - 1 + development_year_shift},{lag},"
            f"{100 * lag},{80 * lag},5,{18_207_684},0,18207684,0,186.997\n"
            for year in cas_schedule_p.ACCIDENT_YEARS
            for lag in cas_schedule_p.DEVELOPMENT_LAGS
        ]
        (raw / f"{line}.csv").write_text(TRIANGLE_COLUMNS + "".join(rows))


def test_complete_triangles_in_thousands_of_dollars_pass(tmp_path: Path) -> None:
    write_triangles(tmp_path)

    [table] = cas_schedule_p.prepare(tmp_path, TODAY)

    assert failed_names(table.report) == []
    assert len(table.frame) == 6 * 100


def test_an_inconsistent_development_year_is_refused(tmp_path: Path) -> None:
    write_triangles(tmp_path, development_year_shift=1)

    [table] = cas_schedule_p.prepare(tmp_path, TODAY)

    assert failed_names(table.report) == ["année de développement = survenance + délai - 1"]


def write_policies(raw: Path) -> None:
    policies = pd.DataFrame(
        {
            "IDpol": [1.0, 3.0, 5.0],
            "ClaimNb": pd.Series([1, 0, 2], dtype="uint8"),
            "Exposure": [0.1, 1.2, 0.5],
            "Area": ["D", "B", "A"],
            "VehPower": pd.Series([5, 6, 7], dtype="uint8"),
            "VehAge": pd.Series([0, 2, 9], dtype="uint8"),
            "DrivAge": pd.Series([55, 46, 30], dtype="uint8"),
            "BonusMalus": pd.Series([50, 50, 90], dtype="uint8"),
            "VehBrand": ["B12", "B6", "B1"],
            "VehGas": ["Regular", "Diesel", "Regular"],
            "Density": [1217.0, 76.0, 3000.0],
            "Region": ["R82", "R72", "R11"],
        }
    )
    policies.to_parquet(raw / fremtpl2.FREQUENCY_FILE)
    claims = pd.DataFrame({"IDpol": [1.0, 7.0], "ClaimAmount": [995.2, 1204.0]})
    claims.to_parquet(raw / fremtpl2.SEVERITY_FILE)


def test_known_defects_of_fremtpl2_are_reported_without_blocking(tmp_path: Path) -> None:
    write_policies(tmp_path)

    policies, claims = fremtpl2.prepare(tmp_path, TODAY)

    assert policies.frame["IDpol"].tolist() == [1, 3, 5]
    assert not check_named(policies.report, "exposition d'au plus un an").is_passed
    assert not policies.report.has_blocking_failure
    assert failed_names(claims.report) == [
        "sinistre relié à un contrat",
        "contrat sinistré qui a un montant",
        "montants aussi nombreux que les sinistres déclarés",
    ]
    assert not claims.report.has_blocking_failure
