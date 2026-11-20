"""Composer, combiner, générer et classer des scénarios (ST-SCN-01, 02, 10, 11)."""

from collections.abc import Callable
from typing import Any
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.services.scenario_repository import ScenarioRepository
from app.services.scenario_service import (
    SCENARIO_GENERATION_KIND,
    ScenarioService,
    built_in_scenarios,
)
from app.services.stress_test_repository import StressTestRepository
from app.services.stress_test_service import STRESS_TEST_KIND, StressTestService
from app.services.threshold_repository import ThresholdRepository
from floorlight_jobs import Job, JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW

Authorization = Callable[..., dict[str, str]]

ROUTE = "/api/v1/risk-lab/scenarios"
TESTS = "/api/v1/risk-lab/stress-tests"
CUSTOM = {
    "name": "Choc de taux maison",
    "description": "Un essai.",
    "horizon": 2,
    "shocks": [{"variable": "POLICY_RATE", "values": [2.0, 4.0]}],
}


class RecordedEvents:
    def publish(self, job: Job) -> None:
        """Rien à publier dans un test."""


def run_job(engine: Engine) -> Job:
    jobs = JobRepository(engine)
    scenarios = ScenarioService(
        jobs, ScenarioRepository(engine), ThresholdRepository(engine), lambda: FIXED_NOW
    )
    tests = StressTestService(jobs, StressTestRepository(engine), scenarios, lambda: FIXED_NOW)
    worker = JobWorker(
        jobs,
        RecordedEvents(),
        {SCENARIO_GENERATION_KIND: scenarios.run_generation, STRESS_TEST_KIND: tests.run},
        lambda: FIXED_NOW,
    )
    finished = worker.run_once()
    assert finished is not None
    return finished


def saved(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [item for item in items if item["kind"] not in {"PREDEFINED", "HISTORICAL"}]


def test_a_composed_scenario_is_kept_and_only_its_author_sees_it(
    api: TestClient, authorization: Authorization
) -> None:
    author = authorization(subject=str(uuid4()))

    created = api.post(ROUTE, json=CUSTOM, headers=author)

    assert created.status_code == 201
    assert created.json()["kind"] == "CUSTOM"
    assert [item["name"] for item in saved(api.get(ROUTE, headers=author).json())] == [
        "Choc de taux maison"
    ]
    stranger = authorization(subject=str(uuid4()))
    assert saved(api.get(ROUTE, headers=stranger).json()) == []


def test_a_slider_out_of_bounds_is_refused_by_the_server(
    api: TestClient, authorization: Authorization
) -> None:
    beyond = {**CUSTOM, "shocks": [{"variable": "POLICY_RATE", "values": [2.0, 40.0]}]}
    unequal = {**CUSTOM, "horizon": 3}

    refused = api.post(ROUTE, json=beyond, headers=authorization())
    shorter = api.post(ROUTE, json=unequal, headers=authorization())

    assert (refused.status_code, refused.json()["code"]) == (400, "SCENARIO_OUT_OF_BOUNDS")
    assert (shorter.status_code, shorter.json()["code"]) == (400, "SCENARIO_TOO_LONG")


def test_a_saved_scenario_can_be_removed_by_its_author_only(
    api: TestClient, authorization: Authorization
) -> None:
    author = authorization(subject=str(uuid4()))
    code = api.post(ROUTE, json=CUSTOM, headers=author).json()["code"]

    other = api.delete(f"{ROUTE}/{code}", headers=authorization(subject=str(uuid4())))
    removed = api.delete(f"{ROUTE}/{code}", headers=author)

    assert (other.status_code, removed.status_code) == (404, 204)


def test_scenarios_combine_in_a_stress_test(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(subject=subject)
    code = api.post(ROUTE, json=CUSTOM, headers=headers).json()["code"]
    request = {"bankCodes": ["TN-WIFAK"], "scenarioCodes": ["RECESSION", code]}

    assert api.post(TESTS, json=request, headers=headers).status_code == 202
    assert run_job(database_engine).status is JobStatus.SUCCEEDED

    run_id = api.get(TESTS, headers=headers).json()[0]["id"]
    run = api.get(f"{TESTS}/{run_id}", headers=headers).json()
    assert run["scenarioName"] == "Récession + Choc de taux maison"
    assert {shock["variable"] for shock in run["shocks"]} >= {"POLICY_RATE", "GDP_GROWTH"}


def test_a_stress_test_cannot_use_the_scenario_of_someone_else(
    api: TestClient, authorization: Authorization
) -> None:
    code = api.post(ROUTE, json=CUSTOM, headers=authorization(subject=str(uuid4()))).json()["code"]

    refused = api.post(
        TESTS,
        json={"bankCodes": ["TN-WIFAK"], "scenarioCodes": [code]},
        headers=authorization(subject=str(uuid4())),
    )

    assert (refused.status_code, refused.json()["code"]) == (404, "SCENARIO_NOT_FOUND")


def test_monte_carlo_keeps_a_generated_scenario(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    headers = authorization(subject=str(uuid4()))
    request = {"bankCode": "ISLAMIC-SECTOR", "kind": "MONTE_CARLO"}

    assert api.post(f"{ROUTE}/generations", json=request, headers=headers).status_code == 202
    assert run_job(database_engine).status is JobStatus.SUCCEEDED

    [generated] = saved(api.get(ROUTE, headers=headers).json())
    assert generated["kind"] == "MONTE_CARLO"
    assert generated["name"].startswith("Monte Carlo")


def test_a_reverse_test_finds_a_scenario_or_explains_why_not(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    headers = authorization(subject=str(uuid4()))
    request = {"bankCode": "CONVENTIONAL-SECTOR", "kind": "REVERSE", "threshold": 0.1}
    api.post(f"{ROUTE}/generations", json=request, headers=headers)
    assert run_job(database_engine).status is JobStatus.SUCCEEDED
    assert saved(api.get(ROUTE, headers=headers).json())[0]["kind"] == "REVERSE"

    already = {"bankCode": "CONVENTIONAL-C", "kind": "REVERSE", "threshold": 0.3}
    api.post(f"{ROUTE}/generations", json=already, headers=headers)
    failed = run_job(database_engine)
    assert failed.status is JobStatus.FAILED
    assert "déjà sous ce seuil" in (failed.error or "")


def test_the_ranking_puts_what_matters_first_with_its_consequence(
    api: TestClient, authorization: Authorization
) -> None:
    ranking = api.get(f"{ROUTE}/rankings/CONVENTIONAL-C", headers=authorization()).json()

    # 8 publiés, 5 hypothétiques liés, 4 épisodes américains, 7 crises rejouées ailleurs
    # 24 scénarios et crises, plus les trois crises ajoutées le 20/11/2026 (EXT-187)
    assert len(ranking) == len(built_in_scenarios()) == 27
    weights = [item["weight"] for item in ranking]
    assert weights == sorted(weights, reverse=True)
    assert all(0 <= item["plausibility"] <= 100 for item in ranking)
    assert all(item["consequence"].startswith("La solvabilité perd") for item in ranking)
    # Les vraies années, jamais « en année 1 » (EXT-70)
    assert not any("en année" in item["consequence"] for item in ranking)


def test_the_heatmap_gives_every_indicator_for_every_scenario(
    api: TestClient, authorization: Authorization
) -> None:
    rows = api.get(f"{ROUTE}/heatmaps/ISLAMIC-SECTOR", headers=authorization()).json()

    assert len(rows) == len(built_in_scenarios())
    assert len(rows[0]["cells"]) == 7
    labels = {cell["code"]: cell["label"] for cell in rows[0]["cells"]}
    assert labels["NPL_RATIO"] == "Financements non performants"
    recession = next(row for row in rows if row["code"] == "RECESSION")
    solvency = next(cell for cell in recession["cells"] if cell["code"] == "SOLVENCY_RATIO")
    assert solvency["change"] < 0


def test_an_unknown_bank_has_no_ranking(api: TestClient, authorization: Authorization) -> None:
    response = api.get(f"{ROUTE}/rankings/INCONNUE", headers=authorization())

    assert response.status_code == 404


def test_the_service_checks_the_permission(api: TestClient, authorization: Authorization) -> None:
    client = authorization("market:read")

    assert api.get(ROUTE, headers=client).status_code == 403
    assert api.post(ROUTE, json=CUSTOM, headers=client).status_code == 403


def test_a_hypothetical_scenario_lists_the_variables_the_model_deduced(
    api: TestClient, authorization: Authorization
) -> None:
    listed = api.get(ROUTE, headers=authorization(subject=str(uuid4()))).json()

    tourism = next(item for item in listed if item["code"] == "TOURISM_CREDIT")
    assert "GDP_GROWTH" in tourism["derivedVariables"]
    recession = next(item for item in listed if item["code"] == "RECESSION")
    assert recession["derivedVariables"] == []
