"""Les stress tests publiés et les résultats officiels (EXT-135, EXT-136, EXT-138, ADR-089)."""

from collections.abc import Callable
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from tests.integration.test_stress_test_integration import REQUEST, ROUTE, run_job

Authorization = Callable[..., dict[str, str]]

PUBLISHED = "/api/v1/risk-lab/published-stress-tests"
SUPERVISORY = "/api/v1/risk-lab/supervisory-results"
READ_PUBLISHED = "stress_results:read"


def my_run(api: TestClient, authorization: Authorization, engine: Engine, subject: str) -> str:
    headers = authorization(subject=subject)
    started = api.post(ROUTE, json={**REQUEST, "severity": "SEVERE"}, headers=headers)
    assert started.status_code == 202
    run_job(engine)
    run_id: str = api.get(ROUTE, headers=headers).json()[0]["id"]
    return run_id


def audited(engine: Engine, action: str) -> list[str]:
    query = text("SELECT target_id FROM audit_outbox WHERE action = :action")
    with engine.connect() as connection:
        return [row[0] for row in connection.execute(query, {"action": action})]


def test_a_severe_run_compares_the_three_levels_and_adds_the_analyses(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    run_id = my_run(api, authorization, database_engine, subject)

    run = api.get(f"{ROUTE}/{run_id}", headers=authorization(subject=subject)).json()

    assert run["severity"] == "SEVERE"
    assert [level["label"] for level in run["severityLevels"]] == ["Faible", "Modéré", "Sévère"]
    assert len(run["breakingPoints"]) == len(run["tornadoes"]) == len(run["credit"]) == 2
    sector = next(item for item in run["liquidity"] if item["bankCode"] == "CONVENTIONAL-SECTOR")
    islamic = next(item for item in run["liquidity"] if item["bankCode"] == "ISLAMIC-SECTOR")
    assert sector["lcrStart"] == 2.528
    assert islamic["lcrStart"] is None
    assert {position["authority"] for position in run["peers"][0]["positions"]} == {
        "EBA",
        "FED",
        "BOE",
    }


def test_the_author_publishes_every_role_reads_and_nothing_is_changed(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    author = str(uuid4())
    run_id = my_run(api, authorization, database_engine, author)

    published = api.put(
        f"{ROUTE}/{run_id}/publication",
        json={"title": "Récession sévère", "note": "Pour la séance de jeudi."},
        headers=authorization(subject=author),
    )
    trader = authorization(READ_PUBLISHED, subject=str(uuid4()))
    listed = api.get(PUBLISHED, headers=trader)
    read = api.get(f"{PUBLISHED}/{run_id}", headers=trader)
    report = api.get(f"{PUBLISHED}/{run_id}/report.pdf", headers=trader)

    assert published.status_code == 200
    assert published.json()["fragileBanks"] >= 0
    assert [item["title"] for item in listed.json()] == ["Récession sévère"]
    assert read.status_code == 200
    assert read.json()["run"]["isPublished"] is True
    assert report.headers["content-type"] == "application/pdf"
    # Lecture seule : le lecteur ne lance rien, ne voit pas les tests de l'auteur, ne publie rien
    assert api.post(ROUTE, json=REQUEST, headers=trader).status_code == 403
    assert api.get(f"{ROUTE}/{run_id}", headers=trader).status_code == 403
    assert (
        api.put(
            f"{ROUTE}/{run_id}/publication", json={"title": "Autre"}, headers=trader
        ).status_code
        == 403
    )
    assert audited(database_engine, "STRESS_TEST_PUBLISHED") == [run_id]


def test_another_analyst_can_neither_publish_nor_withdraw_my_run(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    author = str(uuid4())
    run_id = my_run(api, authorization, database_engine, author)
    stranger = authorization(subject=str(uuid4()))

    publish = api.put(f"{ROUTE}/{run_id}/publication", json={"title": "Le mien"}, headers=stranger)
    api.put(
        f"{ROUTE}/{run_id}/publication",
        json={"title": "Récession"},
        headers=authorization(subject=author),
    )
    withdraw = api.delete(f"{ROUTE}/{run_id}/publication", headers=stranger)

    # Un test d'un autre compte n'existe pas pour moi : 404, jamais 403 (aucune fuite d'existence)
    assert (publish.status_code, withdraw.status_code) == (404, 404)
    assert api.get(f"{PUBLISHED}/{run_id}", headers=stranger).status_code == 200


def test_withdrawing_hides_the_run_and_is_audited(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    author = str(uuid4())
    headers = authorization(subject=author)
    run_id = my_run(api, authorization, database_engine, author)
    api.put(f"{ROUTE}/{run_id}/publication", json={"title": "Récession"}, headers=headers)

    withdrawn = api.delete(f"{ROUTE}/{run_id}/publication", headers=headers)

    assert withdrawn.status_code == 204
    assert api.get(f"{PUBLISHED}/{run_id}", headers=headers).status_code == 404
    assert api.get(f"{ROUTE}/{run_id}", headers=headers).status_code == 200
    assert audited(database_engine, "STRESS_TEST_UNPUBLISHED") == [run_id]


def test_a_role_without_either_permission_reads_nothing(
    api: TestClient, authorization: Authorization
) -> None:
    headers = authorization("market:read")

    assert api.get(PUBLISHED, headers=headers).status_code == 403
    assert api.get(SUPERVISORY, headers=headers).status_code == 403


def test_the_official_results_come_with_their_sources(
    api: TestClient, authorization: Authorization
) -> None:
    body = api.get(SUPERVISORY, headers=authorization(READ_PUBLISHED)).json()

    assert {source["authority"] for source in body["sources"]} == {"EBA", "FED", "BOE"}
    assert all(source["licence"] and source["dataUrl"] for source in body["sources"])
    # 64 banques de l'EBA, 32 de la Réserve fédérale, 7 de la Banque d'Angleterre (EXT-184)
    assert len(body["results"]) == 103
    origins = {item["authority"]: item["minimumOrigin"] for item in body["results"]}
    assert origins == {"EBA": "COMPUTED", "FED": "PUBLISHED", "BOE": "PUBLISHED"}


def test_a_reader_gets_the_same_transparency_as_the_analyst(
    api: TestClient, authorization: Authorization
) -> None:
    # EXT-138 : « avec la même transparence » ; le guide se lit sans pouvoir lancer de test
    guide = api.get("/api/v1/risk-lab/stress-guide", headers=authorization(READ_PUBLISHED))

    assert guide.status_code == 200
    assert len(guide.json()["calculation"]) == 6
    assert guide.json()["why"]
