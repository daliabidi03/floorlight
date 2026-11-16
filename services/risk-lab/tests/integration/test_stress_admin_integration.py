"""L'administration du stress testing (ADM-05, ST-MDL-04) : refus, effets, audit."""

from collections.abc import Callable
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

Authorization = Callable[..., dict[str, str]]

ADMIN_ROUTE = "/api/v1/risk-lab/admin"
SCENARIOS = "/api/v1/risk-lab/scenarios"
MANAGE = "stress_scenario:manage"
REQUEST = {
    "name": "Choc partagé",
    "description": "Pour tous les analystes.",
    "horizon": 2,
    "shocks": [{"variable": "GDP_GROWTH", "values": [-2, -1]}],
}


def audited(engine: Engine, action: str) -> list[dict[str, Any]]:
    query = text("SELECT target_id, details FROM audit_outbox WHERE action = :action")
    with engine.connect() as connection:
        return [dict(row) for row in connection.execute(query, {"action": action}).mappings()]


def test_an_analyst_reads_the_scenarios_and_thresholds_but_changes_nothing(
    api: TestClient, authorization: Authorization
) -> None:
    # EXT-123, ADR-086 : les seuils font les verdicts de l'analyste, il les lit ; l'écriture reste à
    # l'administration
    headers = authorization()

    listed = api.get(f"{ADMIN_ROUTE}/stress-scenarios", headers=headers)
    thresholds = api.get(f"{ADMIN_ROUTE}/stress-thresholds", headers=headers)
    created = api.post(f"{ADMIN_ROUTE}/stress-scenarios", json=REQUEST, headers=headers)
    threshold = api.put(
        f"{ADMIN_ROUTE}/stress-thresholds/SOLVENCY_RATIO",
        json={"orange": 0.13, "red": 0.11},
        headers=headers,
    )

    assert (listed.status_code, thresholds.status_code) == (200, 200)
    assert {created.status_code, threshold.status_code} == {403}


def test_a_role_without_stress_testing_reads_nothing(
    api: TestClient, authorization: Authorization
) -> None:
    headers = authorization("market:read", "order:place")

    assert api.get(f"{ADMIN_ROUTE}/stress-scenarios", headers=headers).status_code == 403
    assert api.get(f"{ADMIN_ROUTE}/stress-thresholds", headers=headers).status_code == 403


def test_a_shared_scenario_reaches_every_analyst_and_is_audited(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    created = api.post(
        f"{ADMIN_ROUTE}/stress-scenarios", json=REQUEST, headers=authorization(MANAGE)
    )
    assert created.status_code == 201
    code = created.json()["code"]

    seen = api.get(SCENARIOS, headers=authorization(subject=str(uuid4()))).json()

    assert [item["kind"] for item in seen if item["code"] == code] == ["SHARED"]
    assert [row["target_id"] for row in audited(database_engine, "STRESS_SCENARIO_CREATED")] == [
        code
    ]


def test_an_analyst_cannot_remove_a_shared_scenario(
    api: TestClient, authorization: Authorization
) -> None:
    subject = str(uuid4())
    headers = authorization(MANAGE, "stress_test:run", subject=subject)
    code = api.post(f"{ADMIN_ROUTE}/stress-scenarios", json=REQUEST, headers=headers).json()["code"]

    removed = api.delete(f"{SCENARIOS}/{code}", headers=headers)

    assert removed.status_code == 404


def test_a_shared_scenario_can_be_changed(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    headers = authorization(MANAGE)
    code = api.post(f"{ADMIN_ROUTE}/stress-scenarios", json=REQUEST, headers=headers).json()["code"]

    updated = api.put(
        f"{ADMIN_ROUTE}/stress-scenarios/{code}",
        json={**REQUEST, "name": "Choc corrigé"},
        headers=headers,
    )

    assert updated.status_code == 200
    assert updated.json()["name"] == "Choc corrigé"
    assert audited(database_engine, "STRESS_SCENARIO_UPDATED")[0]["details"] == {
        "name": "Choc corrigé"
    }


def test_a_scenario_out_of_bounds_is_refused(api: TestClient, authorization: Authorization) -> None:
    request = {**REQUEST, "shocks": [{"variable": "GDP_GROWTH", "values": [-90, -1]}]}

    refused = api.post(
        f"{ADMIN_ROUTE}/stress-scenarios", json=request, headers=authorization(MANAGE)
    )

    assert refused.status_code == 400


def test_a_predefined_scenario_cannot_be_rewritten(
    api: TestClient, authorization: Authorization
) -> None:
    refused = api.put(
        f"{ADMIN_ROUTE}/stress-scenarios/RECESSION", json=REQUEST, headers=authorization(MANAGE)
    )

    assert refused.status_code == 400
    assert refused.json()["code"] == "BUILT_IN_SCENARIO"


def test_an_archived_model_leaves_the_tests_then_comes_back(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    admin = authorization(MANAGE)
    analyst = authorization()
    route = f"{ADMIN_ROUTE}/stress-scenarios/RECESSION/status"

    archived = api.put(route, json={"isArchived": True}, headers=admin)
    codes = [item["code"] for item in api.get(SCENARIOS, headers=analyst).json()]
    run = api.post(
        "/api/v1/risk-lab/stress-tests",
        json={"bankCodes": ["ISLAMIC-SECTOR"], "scenarioCodes": ["RECESSION"]},
        headers=analyst,
    )
    managed = api.get(f"{ADMIN_ROUTE}/stress-scenarios", headers=admin).json()
    restored = api.put(route, json={"isArchived": False}, headers=admin)
    codes_after = [item["code"] for item in api.get(SCENARIOS, headers=analyst).json()]

    assert archived.json()["isArchived"] is True
    assert "RECESSION" not in codes
    assert run.status_code == 404
    assert [item["isArchived"] for item in managed if item["code"] == "RECESSION"] == [True]
    assert restored.json()["isArchived"] is False
    assert "RECESSION" in codes_after
    assert len(audited(database_engine, "STRESS_SCENARIO_ARCHIVED")) == 1
    assert len(audited(database_engine, "STRESS_SCENARIO_RESTORED")) == 1


def test_a_search_finds_a_scenario_by_its_name(
    api: TestClient, authorization: Authorization
) -> None:
    found = api.get(
        f"{ADMIN_ROUTE}/stress-scenarios",
        params={"query": "récession"},
        headers=authorization(MANAGE),
    ).json()

    assert [item["code"] for item in found] == ["RECESSION"]


def test_an_unknown_scenario_cannot_be_archived(
    api: TestClient, authorization: Authorization
) -> None:
    missing = api.put(
        f"{ADMIN_ROUTE}/stress-scenarios/{uuid4()}/status",
        json={"isArchived": True},
        headers=authorization(MANAGE),
    )

    assert missing.status_code == 404


def test_a_changed_threshold_changes_the_zones_and_is_audited(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    def solvency_zone() -> str:
        rows = api.get(f"{SCENARIOS}/heatmaps/ISLAMIC-SECTOR", headers=authorization()).json()
        recession = next(row for row in rows if row["code"] == "RECESSION")
        zones = {cell["code"]: cell["zone"] for cell in recession["cells"]}
        return str(zones["SOLVENCY_RATIO"])

    before = solvency_zone()
    changed = api.put(
        f"{ADMIN_ROUTE}/stress-thresholds/SOLVENCY_RATIO",
        json={"orange": 0.50, "red": 0.40},
        headers=authorization(MANAGE),
    )

    assert changed.status_code == 200
    assert changed.json()["defaultOrange"] == 0.12
    assert changed.json()["changedAt"] is not None
    assert solvency_zone() == "RED"
    assert before != "RED"
    assert audited(database_engine, "STRESS_THRESHOLD_CHANGED")[0]["target_id"] == "SOLVENCY_RATIO"


def test_thresholds_in_the_wrong_order_are_refused_and_not_audited(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    refused = api.put(
        f"{ADMIN_ROUTE}/stress-thresholds/SOLVENCY_RATIO",
        json={"orange": 0.08, "red": 0.10},
        headers=authorization(MANAGE),
    )

    assert refused.status_code == 400
    assert refused.json()["code"] == "THRESHOLDS_NOT_ORDERED"
    assert audited(database_engine, "STRESS_THRESHOLD_CHANGED") == []


def test_every_threshold_is_listed_with_its_direction(
    api: TestClient, authorization: Authorization
) -> None:
    listed = api.get(f"{ADMIN_ROUTE}/stress-thresholds", headers=authorization(MANAGE)).json()

    assert len(listed) == 7
    by_code = {item["code"]: item for item in listed}
    assert by_code["SOLVENCY_RATIO"]["isLowBad"] is True
    assert by_code["NPL_RATIO"]["isLowBad"] is False
    assert by_code["NPL_RATIO"]["label"] == "Créances classées / Financements non performants"


def test_every_threshold_says_where_it_comes_from_and_where_the_banks_start(
    api: TestClient, authorization: Authorization
) -> None:
    listed = api.get(f"{ADMIN_ROUTE}/stress-thresholds", headers=authorization(MANAGE)).json()
    by_code = {item["code"]: item for item in listed}
    solvency = by_code["SOLVENCY_RATIO"]

    # La solvabilité : une règle de la BCT, citée ; les autres : des repères, dits tels quels
    assert solvency["basis"] == "REGULATORY"
    assert solvency["sourceUrl"].startswith("https://www.bct.gov.tn")
    assert by_code["NPL_RATIO"]["basis"] == "READING_MARK"
    assert by_code["NPL_RATIO"]["sourceUrl"] is None
    # Les banques au départ, fin 2024 : au-dessus du minimum de 10 %
    assert solvency["baseYear"] == 2024
    assert solvency["conventionalValue"] > 0.10
    assert solvency["islamicValue"] > 0.10


def test_every_scenario_says_where_its_values_come_from(
    api: TestClient, authorization: Authorization
) -> None:
    listed = api.get(f"{ADMIN_ROUTE}/stress-scenarios", headers=authorization(MANAGE)).json()
    by_code = {item["code"]: item for item in listed}

    assert "Réserve fédérale" in by_code["RATE_SHOCK"]["rationale"]
    assert "États-Unis" in by_code["CRISIS_2008"]["rationale"]
    assert by_code["RATE_SHOCK"]["years"] == [2025, 2026, 2027]
