"""Les produits d'assurance (ACT-00) : créer, modifier, archiver, et chacun les siens."""

from collections.abc import Callable
from uuid import uuid4

from fastapi.testclient import TestClient

Authorization = Callable[..., dict[str, str]]

ROUTE = "/api/v1/risk-lab/actuarial/products"
USE = "actuarial:use"
REQUEST = {
    "name": "Auto tiers",
    "branch": "MOTOR",
    "coverages": ["Responsabilité civile"],
    "deductible": "150.00",
    "coverageLimit": "50000.00",
    "expenseLoading": "0.2500",
    "profitLoading": "0.0500",
    "currency": "EUR",
}


def test_the_module_is_refused_without_its_permission(
    api: TestClient, authorization: Authorization
) -> None:
    headers = authorization("market:read")

    assert api.get(ROUTE, headers=headers).status_code == 403
    assert api.post(ROUTE, json=REQUEST, headers=headers).status_code == 403
    assert api.get("/api/v1/risk-lab/actuarial/dataset", headers=headers).status_code == 403


def test_a_product_keeps_its_amounts_exactly(api: TestClient, authorization: Authorization) -> None:
    created = api.post(ROUTE, json=REQUEST, headers=authorization(USE))

    assert created.status_code == 201
    body = created.json()
    assert body["deductible"] == "150.00"
    assert body["expenseLoading"] == "0.2500"
    assert body["branchLabel"] == "Automobile"
    assert body["isArchived"] is False


def test_a_product_can_be_modified_and_listed_by_its_owner_only(
    api: TestClient, authorization: Authorization
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    other = authorization(USE, subject=str(uuid4()))
    product_id = api.post(ROUTE, json=REQUEST, headers=headers).json()["id"]

    updated = api.put(
        f"{ROUTE}/{product_id}", json={**REQUEST, "deductible": "300.00"}, headers=headers
    )
    refused = api.put(f"{ROUTE}/{product_id}", json=REQUEST, headers=other)

    assert updated.json()["deductible"] == "300.00"
    assert refused.status_code == 404
    assert api.get(ROUTE, headers=other).json() == []
    assert [item["id"] for item in api.get(ROUTE, headers=headers).json()] == [product_id]


def test_a_product_is_archived_then_restored(api: TestClient, authorization: Authorization) -> None:
    headers = authorization(USE)
    product_id = api.post(ROUTE, json=REQUEST, headers=headers).json()["id"]

    archived = api.put(f"{ROUTE}/{product_id}/status", json={"isArchived": True}, headers=headers)
    restored = api.put(f"{ROUTE}/{product_id}/status", json={"isArchived": False}, headers=headers)

    assert archived.json()["isArchived"] is True
    assert restored.json()["isArchived"] is False


def test_a_product_without_limit_is_accepted(api: TestClient, authorization: Authorization) -> None:
    created = api.post(ROUTE, json={**REQUEST, "coverageLimit": None}, headers=authorization(USE))

    assert created.status_code == 201
    assert created.json()["coverageLimit"] is None


def test_too_many_loadings_are_refused(api: TestClient, authorization: Authorization) -> None:
    refused = api.post(
        ROUTE,
        json={**REQUEST, "expenseLoading": "0.6000", "profitLoading": "0.3000"},
        headers=authorization(USE),
    )

    assert refused.status_code == 400
    assert refused.json()["code"] == "LOADINGS_TOO_HIGH"


def test_a_limit_below_the_deductible_is_refused(
    api: TestClient, authorization: Authorization
) -> None:
    refused = api.post(
        ROUTE, json={**REQUEST, "coverageLimit": "100.00"}, headers=authorization(USE)
    )

    assert refused.status_code == 400
    assert refused.json()["code"] == "LIMIT_BELOW_DEDUCTIBLE"


def test_a_product_needs_at_least_one_coverage(
    api: TestClient, authorization: Authorization
) -> None:
    refused = api.post(ROUTE, json={**REQUEST, "coverages": []}, headers=authorization(USE))

    assert refused.status_code == 400


def test_the_dataset_says_its_source_and_its_treatments(
    api: TestClient, authorization: Authorization
) -> None:
    dataset = api.get("/api/v1/risk-lab/actuarial/dataset", headers=authorization(USE)).json()

    assert dataset["policyCount"] == 100_000
    assert dataset["licence"].startswith("CC0")
    assert dataset["currency"] == "EUR"
    assert len(dataset["treatments"]) == 5
    assert 0.07 < dataset["claimFrequency"] < 0.08
