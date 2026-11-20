"""Un stress test de bout en bout : le job, le résultat figé, les refus (ST-00)."""

from collections.abc import Callable
from typing import Any, cast
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.services.bank_catalogue import load_catalogue
from app.services.scenario_repository import ScenarioRepository
from app.services.scenario_service import ScenarioService
from app.services.stress_test_repository import StressTestRepository
from app.services.stress_test_service import STRESS_TEST_KIND, StressTestService
from app.services.threshold_repository import ThresholdRepository
from floorlight_jobs import Job, JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW

Authorization = Callable[..., dict[str, str]]

ROUTE = "/api/v1/risk-lab/stress-tests"
REQUEST = {
    "bankCodes": ["CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"],
    "scenarioCodes": ["RECESSION"],
}


class RecordedEvents:
    def publish(self, job: Job) -> None:
        """Rien à publier dans un test."""


def run_job(engine: Engine) -> None:
    jobs = JobRepository(engine)
    scenarios = ScenarioService(
        jobs, ScenarioRepository(engine), ThresholdRepository(engine), lambda: FIXED_NOW
    )
    service = StressTestService(jobs, StressTestRepository(engine), scenarios, lambda: FIXED_NOW)
    worker = JobWorker(jobs, RecordedEvents(), {STRESS_TEST_KIND: service.run}, lambda: FIXED_NOW)
    finished = worker.run_once()
    assert finished is not None
    assert finished.status is JobStatus.SUCCEEDED


def stress_test(
    api: TestClient, authorization: Authorization, engine: Engine, subject: str
) -> dict[str, Any]:
    headers = authorization(subject=subject)
    assert api.post(ROUTE, json=REQUEST, headers=headers).status_code == 202
    run_job(engine)
    listed = api.get(ROUTE, headers=headers).json()
    return cast(dict[str, Any], api.get(f"{ROUTE}/{listed[0]['id']}", headers=headers).json())


def test_a_stress_test_gives_each_bank_its_trajectory_and_its_losses(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    run = stress_test(api, authorization, database_engine, str(uuid4()))

    assert run["scenarioName"] == "Récession"
    assert run["horizon"] == 3
    # Les vraies années (EXT-70) : bilans de fin 2024, puis 2025 à 2027
    assert run["baseYear"] == 2024
    assert run["years"] == [2025, 2026, 2027]
    conventional, islamic = run["banks"]
    assert conventional["bankType"] == "CONVENTIONAL"
    solvency = next(item for item in islamic["indicators"] if item["code"] == "SOLVENCY_RATIO")
    assert len(solvency["values"]) == 3
    assert solvency["values"][0] < solvency["start"]
    assert islamic["absorbedByDepositors"] > 0
    assert conventional["absorbedByDepositors"] == 0
    assert 0 <= islamic["resilienceScore"] <= 100
    assert run["unemploymentSensitivity"] > 0


def test_the_islamic_bank_keeps_its_own_words(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    run = stress_test(api, authorization, database_engine, str(uuid4()))

    labels = {item["code"]: item["label"] for item in run["banks"][1]["indicators"]}
    assert labels["NPL_RATIO"] == "Financements non performants"


def test_a_stress_test_is_read_only_by_its_owner(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    run = stress_test(api, authorization, database_engine, str(uuid4()))

    stranger = authorization(subject=str(uuid4()))
    assert api.get(f"{ROUTE}/{run['id']}", headers=stranger).status_code == 404


def test_an_unknown_bank_or_scenario_is_refused(
    api: TestClient, authorization: Authorization
) -> None:
    bank = api.post(
        ROUTE,
        json={"bankCodes": ["INCONNUE"], "scenarioCodes": ["RECESSION"]},
        headers=authorization(),
    )
    scenario = api.post(
        ROUTE,
        json={"bankCodes": ["TN-WIFAK"], "scenarioCodes": ["INCONNU"]},
        headers=authorization(),
    )
    empty = api.post(
        ROUTE, json={"bankCodes": [], "scenarioCodes": ["RECESSION"]}, headers=authorization()
    )

    assert (bank.status_code, bank.json()["code"]) == (404, "BANK_NOT_FOUND")
    assert (scenario.status_code, scenario.json()["code"]) == (404, "SCENARIO_NOT_FOUND")
    assert empty.status_code == 400


def test_the_published_scenarios_and_the_replayed_crises_are_listed(
    api: TestClient, authorization: Authorization
) -> None:
    scenarios = api.get("/api/v1/risk-lab/scenarios", headers=authorization()).json()

    kinds = [item["kind"] for item in scenarios]
    # 8 modèles publiés et 5 scénarios hypothétiques liés (EXT-165)
    assert kinds.count("PREDEFINED") == 13
    # 4 épisodes américains et 7 crises rejouées dans leur pays (EXT-163)
    # Onze crises rejouées, plus le taper tantrum, le franc suisse et le Brexit (EXT-187)
    assert kinds.count("HISTORICAL") == 14
    assert scenarios[0]["shocks"][0]["label"] == "Taux d'intérêt"


def test_the_service_checks_the_permission(api: TestClient, authorization: Authorization) -> None:
    refused = api.post(ROUTE, json=REQUEST, headers=authorization("market:read"))

    assert refused.status_code == 403


def test_a_stress_test_gives_a_pdf_report_to_its_owner_only(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    run = stress_test(api, authorization, database_engine, subject)

    report = api.get(f"{ROUTE}/{run['id']}/report.pdf", headers=authorization(subject=subject))
    refused = api.get(
        f"{ROUTE}/{run['id']}/report.pdf", headers=authorization(subject=str(uuid4()))
    )

    assert report.status_code == 200
    assert report.headers["content-type"] == "application/pdf"
    assert report.content.startswith(b"%PDF-")
    assert refused.status_code == 404


def test_the_explanations_add_up_to_what_the_run_stored(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    run = stress_test(api, authorization, database_engine, subject)

    answer = api.get(f"{ROUTE}/{run['id']}/explanations", headers=authorization(subject=subject))

    assert answer.status_code == 200
    explained = answer.json()["banks"]
    assert [item["bankCode"] for item in explained] == [bank["bankCode"] for bank in run["banks"]]
    stored = run["banks"][0]["indicators"][0]
    assert stored["code"] == "SOLVENCY_RATIO"
    lost = (min(stored["values"]) - stored["start"]) * 100
    shares = [item["points"] for item in explained[0]["contributions"]]
    assert sum(shares) == pytest.approx(lost)
    assert explained[0]["driversAnswer"]
    # Tout le panel : deux groupes de la BCT, onze banques cotées et la Banque Zitouna, sans
    # banque fictive (EXT-181, EXT-185)
    assert len(answer.json()["panel"]) == len(load_catalogue().banks) == 14


def test_two_banks_can_be_compared_on_a_run_that_tested_only_one_of_them(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    run = stress_test(api, authorization, database_engine, subject)

    gap = api.get(
        f"{ROUTE}/{run['id']}/bank-gaps",
        params={"first": "CONVENTIONAL-B", "second": "ISLAMIC-C"},
        headers=authorization(subject=subject),
    )
    unknown = api.get(
        f"{ROUTE}/{run['id']}/bank-gaps",
        params={"first": "INCONNUE", "second": "ISLAMIC-C"},
        headers=authorization(subject=subject),
    )
    refused = api.get(
        f"{ROUTE}/{run['id']}/bank-gaps",
        params={"first": "CONVENTIONAL-B", "second": "ISLAMIC-C"},
        headers=authorization(subject=str(uuid4())),
    )

    assert gap.status_code == 200
    body = gap.json()
    difference = body["secondPoints"] - body["firstPoints"]
    assert sum(item["points"] for item in body["contributions"]) == pytest.approx(difference)
    assert unknown.status_code == 404
    assert refused.status_code == 404


def test_the_administration_finds_every_stress_test(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    stress_test(api, authorization, database_engine, str(uuid4()))

    found = api.get("/api/v1/risk-lab/admin/results", headers=authorization("results:read")).json()

    assert [(item["kindLabel"], item["name"]) for item in found] == [("Stress test", "Récession")]


def test_a_bank_of_the_european_stress_test_can_be_stressed_like_any_other(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    headers = authorization(subject=str(uuid4()))
    bank = load_catalogue().international[0]
    request = {"bankCodes": [bank.code], "scenarioCodes": ["RECESSION"]}

    assert api.post(ROUTE, json=request, headers=headers).status_code == 202
    run_job(database_engine)
    listed = api.get(ROUTE, headers=headers).json()
    run = api.get(f"{ROUTE}/{listed[0]['id']}", headers=headers).json()

    [stressed] = run["banks"]
    # Ses montants sont en euros, et le résultat le dit
    assert stressed["currency"] == "EUR"
    solvency = next(item for item in stressed["indicators"] if item["code"] == "SOLVENCY_RATIO")
    # Le départ est le CET1 publié par l'EBA ; la récession le fait baisser
    assert solvency["start"] == bank.profile.equity / bank.profile.risk_weighted_assets
    assert min(solvency["values"]) < solvency["start"]


def test_the_list_says_which_banks_each_test_covered_and_their_lowest_solvency(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    run = stress_test(api, authorization, database_engine, subject)

    [listed] = api.get(ROUTE, headers=authorization(subject=subject)).json()

    tested = {bank["code"]: bank for bank in listed["testedBanks"]}
    assert set(tested) == {"CONVENTIONAL-SECTOR", "ISLAMIC-SECTOR"}
    islamic = next(bank for bank in run["banks"] if bank["bankCode"] == "ISLAMIC-SECTOR")
    solvency = next(item for item in islamic["indicators"] if item["code"] == "SOLVENCY_RATIO")
    # Pour la fiche d'une banque (EXT-174) : le départ et le plus bas
    assert tested["ISLAMIC-SECTOR"]["solvencyLowest"] == min(
        [solvency["start"], *solvency["values"]]
    )


def test_an_old_teaching_profile_is_refused_at_launch_but_the_demo_bank_runs_labelled(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(subject=subject)
    refused = api.post(
        ROUTE, json={"bankCodes": ["ISLAMIC-A"], "scenarioCodes": ["RECESSION"]}, headers=headers
    )
    demo = {"bankCodes": ["CONVENTIONAL-C", "TN-BIAT"], "scenarioCodes": ["RATE_SHOCK"]}

    # EXT-181 : un profil fictif retiré se relit, il ne se relance plus
    assert (refused.status_code, refused.json()["code"]) == (422, "BANK_RETIRED")
    assert api.post(ROUTE, json=demo, headers=headers).status_code == 202
    run_job(database_engine)
    run_id = api.get(ROUTE, headers=headers).json()[0]["id"]
    run = api.get(f"{ROUTE}/{run_id}", headers=headers).json()
    notes = {bank["bankCode"]: bank["profileNote"] for bank in run["banks"]}
    assert notes == {"CONVENTIONAL-C": "Banque fictive — démonstration", "TN-BIAT": None}
    summary = api.get(ROUTE, headers=headers).json()[0]
    tested = {bank["code"]: bank["profileNote"] for bank in summary["testedBanks"]}
    assert tested["CONVENTIONAL-C"] == "Banque fictive — démonstration"
