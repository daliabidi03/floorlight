"""Indicateurs macroéconomiques sur une vraie base : instantané de la migration, import, route."""

import shutil
from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.commands.import_history import macro_summary
from app.domain.macro import MacroIndicatorKind, Zone
from app.services.macro_import import import_macro
from app.services.macro_repository import MacroRepository
from app.services.macro_sources import MACRO_DATASETS

AuthorizationHeader = Callable[..., dict[str, str]]
ROUTE = "/api/v1/market/macro-indicators"
FIXTURES = Path(__file__).parents[1] / "fixtures" / "macro"
SNAPSHOT_RETRIEVED_AT = "2026-10-28T01:00:00Z"
BIS_HEADER = "FREQ,REF_AREA,TIME_PERIOD,OBS_VALUE\n"


@pytest.fixture
def restore_macro(database_engine: Engine) -> Iterator[None]:
    """La base est partagée par tous les tests : l'instantané est remis après un import."""
    with database_engine.connect() as connection:
        rows = connection.execute(text("SELECT * FROM macro_indicators")).mappings().all()
        dates = connection.execute(
            text("SELECT code, retrieved_at FROM data_sources WHERE kind = 'MACRO'")
        ).all()
    yield
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM macro_indicators"))
        connection.execute(
            text(
                """
                INSERT INTO macro_indicators (zone, kind, frequency, period, period_end, value,
                    source, observed_on, source_updated_on)
                VALUES (:zone, :kind, :frequency, :period, :period_end, :value, :source,
                    :observed_on, :source_updated_on)
                """
            ),
            [dict(row) for row in rows],
        )
        for code, retrieved_at in dates:
            connection.execute(
                text("UPDATE data_sources SET retrieved_at = :at WHERE code = :code"),
                {"at": retrieved_at, "code": code},
            )


def indicator(body: dict[str, Any], zone: str, kind: str) -> dict[str, Any]:
    """La ligne d'une zone et d'un indicateur dans la réponse JSON."""
    [found] = [i for i in body["indicators"] if i["zone"] == zone and i["kind"] == kind]
    return dict(found)


def test_the_snapshot_is_served_with_its_trend_and_sources(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    response = api.get(ROUTE, headers=authorization())

    assert response.status_code == 200
    body = response.json()
    # 6 zones x 4 indicateurs, dans l'ordre des zones puis des indicateurs
    assert len(body["indicators"]) == 24
    assert [(i["zone"], i["kind"]) for i in body["indicators"][:5]] == [
        ("US", "POLICY_RATE"),
        ("US", "INFLATION"),
        ("US", "UNEMPLOYMENT"),
        ("US", "GDP_GROWTH"),
        ("EA", "POLICY_RATE"),
    ]
    # Octobre en cours, lu chaque jour à la Fed de New York (migration 0022) ; septembre clos, BRI
    assert body["indicators"][0] == {
        "zone": "US",
        "currency": "USD",
        "kind": "POLICY_RATE",
        "frequency": "M",
        "latest": {
            "period": "2026-10",
            "periodEnd": "2026-10-31",
            "value": 0.03875,
            "source": "NY_FED_RATES",
            "observedOn": "2026-10-27",
            "sourceUpdatedOn": None,
        },
        "previous": {
            "period": "2026-09",
            "periodEnd": "2026-09-30",
            "value": 0.03875,
            "source": "BIS_STATISTICS",
            "observedOn": None,
            "sourceUpdatedOn": None,
        },
        "change": 0.0,
        "source": "NY_FED_RATES",
    }
    swiss_unemployment = indicator(body, "CH", "UNEMPLOYMENT")
    assert swiss_unemployment["frequency"] == "Q"
    assert swiss_unemployment["latest"]["periodEnd"] == "2026-06-30"
    assert swiss_unemployment["change"] == -0.00034147
    sources = {source["code"]: source for source in body["sources"]}
    assert set(sources) == {
        "BIS_STATISTICS",
        "OECD_DATA",
        "ECB_DATA",
        "NY_FED_RATES",
        "BCT_INDICATORS",
        "INS_TUNISIA",
        "WORLD_BANK_WDI",
    }
    assert sources["OECD_DATA"]["retrievedAt"] == SNAPSHOT_RETRIEVED_AT
    assert "CC BY 4.0" in sources["OECD_DATA"]["licence"]
    # La mention exigée par la Fed de New York accompagne son taux
    assert (
        "subject to the Terms of Use posted at newyorkfed.org"
        in (sources["NY_FED_RATES"]["licence"])
    )


def test_tunisia_is_followed_with_its_official_sources(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    body = api.get(ROUTE, headers=authorization()).json()

    policy_rate = indicator(body, "TN", "POLICY_RATE")
    assert policy_rate["currency"] == "TND"
    assert policy_rate["latest"]["value"] == 0.07
    assert policy_rate["latest"]["observedOn"] == "2026-10-28"
    inflation = indicator(body, "TN", "INFLATION")
    # INS : 5,6 % en septembre 2026, 5,4 % en août ; page mise à jour le 05/10/2026
    assert (inflation["latest"]["period"], inflation["latest"]["value"]) == ("2026-09", 0.056)
    assert inflation["change"] == 0.002
    assert inflation["latest"]["sourceUpdatedOn"] == "2026-10-05"
    unemployment = indicator(body, "TN", "UNEMPLOYMENT")
    assert (unemployment["frequency"], unemployment["latest"]["period"]) == ("A", "2025")
    assert unemployment["source"] == "WORLD_BANK_WDI"


def test_reading_the_indicators_requires_the_market_permission(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    response = api.get(ROUTE, headers=authorization("portfolio:manage"))

    assert response.status_code == 403


@pytest.mark.usefixtures("restore_macro")
def test_importing_the_retrieved_files_gives_the_snapshot_back(
    api: TestClient, authorization: AuthorizationHeader, database_engine: Engine, tmp_path: Path
) -> None:
    before = api.get(ROUTE, headers=authorization()).json()["indicators"]
    shutil.copytree(FIXTURES, tmp_path / "macro")

    report = import_macro(database_engine, tmp_path, datetime(2026, 10, 28, 1, tzinfo=UTC))

    # Les fichiers de l'instantané : l'import donne exactement les chiffres de la migration
    assert api.get(ROUTE, headers=authorization()).json()["indicators"] == before
    assert report.missing == []
    assert macro_summary(report) == "  Macroéconomie : 40 chiffres importés (6 fichiers)"


@pytest.mark.usefixtures("restore_macro")
def test_an_import_replaces_the_series_it_contains_and_dates_its_source(
    api: TestClient, authorization: AuthorizationHeader, database_engine: Engine, tmp_path: Path
) -> None:
    (tmp_path / "macro").mkdir()
    (tmp_path / "macro" / "bis-policy-rates.csv").write_text(
        BIS_HEADER + "M,US,2026-09,3.875\nM,US,2026-10,4.125\n"
    )

    report = import_macro(database_engine, tmp_path, datetime(2026, 11, 2, 7, tzinfo=UTC))

    body = api.get(ROUTE, headers=authorization()).json()
    us_rate = indicator(body, "US", "POLICY_RATE")
    # Le mois clos publié par la BRI prend la place du chiffre relevé en cours de mois
    assert us_rate["latest"] == {
        "period": "2026-10",
        "periodEnd": "2026-10-31",
        "value": 0.04125,
        "source": "BIS_STATISTICS",
        "observedOn": None,
        "sourceUpdatedOn": None,
    }
    assert us_rate["change"] == 0.0025
    # Les séries absentes du fichier gardent leurs chiffres
    assert indicator(body, "EA", "POLICY_RATE")["latest"]["value"] == 0.025
    sources = {source["code"]: source["retrievedAt"] for source in body["sources"]}
    assert sources["BIS_STATISTICS"] == "2026-11-02T07:00:00Z"
    assert sources["OECD_DATA"] == SNAPSHOT_RETRIEVED_AT
    assert report.missing == [
        dataset.file for dataset in MACRO_DATASETS if dataset.file != "macro/bis-policy-rates.csv"
    ]


def test_the_latest_figure_of_one_indicator_is_the_one_of_the_snapshot(
    database_engine: Engine,
) -> None:
    repository = MacroRepository(database_engine)
    snapshot = {(item.zone, item.kind): item for item in repository.latest(1)}

    for zone in Zone:
        found = repository.latest_of(zone, MacroIndicatorKind.POLICY_RATE)
        assert found == snapshot.get((zone, MacroIndicatorKind.POLICY_RATE))


@pytest.mark.usefixtures("restore_macro")
def test_an_indicator_never_published_has_no_latest_figure(database_engine: Engine) -> None:
    with database_engine.begin() as connection:
        connection.execute(
            text("DELETE FROM macro_indicators WHERE zone = 'JP' AND kind = 'POLICY_RATE'")
        )

    found = MacroRepository(database_engine).latest_of(Zone.JAPAN, MacroIndicatorKind.POLICY_RATE)

    assert found is None
