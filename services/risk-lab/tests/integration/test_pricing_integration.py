"""Tarifer de bout en bout (ACT-01) : entraîner, comparer, calculer une prime expliquée."""

from collections.abc import Callable
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.ml.model_store import TrainingRecord
from app.services import pricing_service
from app.services.pricing_repository import PricingRepository
from app.services.pricing_service import PRICING_TRAINING_KIND, PricingService
from app.services.product_repository import ProductRepository
from app.services.product_service import ProductService
from floorlight_jobs import Job, JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW

Authorization = Callable[..., dict[str, str]]

ROUTE = "/api/v1/risk-lab/actuarial"
USE = "actuarial:use"
PRODUCT = {
    "name": "Auto tiers",
    "branch": "MOTOR",
    "coverages": ["Responsabilité civile"],
    "deductible": "0.00",
    "coverageLimit": None,
    "expenseLoading": "0.2500",
    "profitLoading": "0.0500",
    "currency": "EUR",
}
CONTRACT = {
    "driverAge": 30,
    "bonusMalus": 90,
    "vehicleAge": 5,
    "vehiclePower": 7,
    "density": 500,
    "area": "C",
    "fuel": "Diesel",
    "vehicleBrand": "B1",
    "region": "R11",
}
TRAINING = {"name": "Tarif GLM", "algorithm": "GLM", "variables": ["bonus_malus", "driver_age"]}


class FakeStore:
    def save_measures(self, record: TrainingRecord) -> str:
        return f"run-{record.run_name}"


def pricing_of(engine: Engine) -> PricingService:
    products = ProductService(ProductRepository(engine), lambda: FIXED_NOW)
    return PricingService(
        JobRepository(engine),
        PricingRepository(engine),
        products,
        FakeStore(),
        lambda: FIXED_NOW,
    )


class RecordedEvents:
    def publish(self, job: Job) -> None:
        """Rien à publier dans un test."""


def run_job(engine: Engine) -> Job:
    worker = JobWorker(
        JobRepository(engine),
        RecordedEvents(),
        {PRICING_TRAINING_KIND: pricing_of(engine).run},
        lambda: FIXED_NOW,
    )
    finished = worker.run_once()
    assert finished is not None
    return finished


def trained(
    api: TestClient, authorization: Authorization, engine: Engine, subject: str
) -> dict[str, Any]:
    headers = authorization(USE, subject=subject)
    assert api.post(f"{ROUTE}/pricing-models", json=TRAINING, headers=headers).status_code == 202
    assert run_job(engine).status is JobStatus.SUCCEEDED
    models: list[dict[str, Any]] = api.get(f"{ROUTE}/pricing-models", headers=headers).json()
    return models[0]


@pytest.fixture(autouse=True)
def fewer_refits(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.ml.pricing_models.REFITS", 2)
    monkeypatch.setattr("app.ml.pricing_models.GLOBAL_CONTRACTS", 3)
    pricing_service.fitted_model.cache_clear()


def test_a_training_is_compared_to_the_reference(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    model = trained(api, authorization, database_engine, str(uuid4()))

    assert model["algorithmLabel"].startswith("GLM")
    assert [item["value"] for item in model["variables"]] == ["driver_age", "bonus_malus"]
    assert model["reference"]["gini"] == 0
    assert model["measures"]["gini"] > 0
    assert model["measures"]["premiumDeviance"] < model["reference"]["premiumDeviance"]
    assert len(model["measures"]["claimShares"]) == 21
    assert model["spread"] > 0
    assert model["mlflowRunId"] == "run-tarif-glm"


def test_a_premium_is_explained_and_uses_the_loadings(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=headers).json()

    answer = api.post(
        f"{ROUTE}/pricing-models/{model['id']}/quotes",
        json={"productId": product["id"], "contract": CONTRACT},
        headers=headers,
    )

    assert answer.status_code == 200
    quote = answer.json()
    assert quote["coverageShare"] == pytest.approx(1.0)
    pure = float(quote["purePremium"])
    assert float(quote["commercialPremium"]) == pytest.approx(pure / 0.7, abs=0.01)
    assert float(quote["lowPremium"]) < float(quote["commercialPremium"])
    assert float(quote["highPremium"]) > float(quote["commercialPremium"])
    explanation = quote["explanation"]
    shares = sum(item["contribution"] for item in explanation["contributions"])
    assert shares == pytest.approx(explanation["output"] - explanation["baseValue"], rel=1e-6)
    assert explanation["sentence"].startswith("La prime pure est")
    assert {item["code"] for item in explanation["checkWeights"]} == {"driver_age", "bonus_malus"}


def test_a_deductible_lowers_the_pure_premium(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    route = f"{ROUTE}/pricing-models/{model['id']}/quotes"
    free = api.post(f"{ROUTE}/products", json=PRODUCT, headers=headers).json()
    held = api.post(
        f"{ROUTE}/products", json={**PRODUCT, "deductible": "500.00"}, headers=headers
    ).json()

    without = api.post(
        route, json={"productId": free["id"], "contract": CONTRACT}, headers=headers
    ).json()
    with_deductible = api.post(
        route, json={"productId": held["id"], "contract": CONTRACT}, headers=headers
    ).json()

    assert with_deductible["coverageShare"] < 1
    assert float(with_deductible["purePremium"]) < float(without["purePremium"])


@pytest.mark.parametrize("change", [{"branch": "HOME"}, {"currency": "TND"}])
def test_a_premium_is_refused_outside_what_the_contracts_cover(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    change: dict[str, str],
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    product = api.post(f"{ROUTE}/products", json={**PRODUCT, **change}, headers=headers).json()

    refused = api.post(
        f"{ROUTE}/pricing-models/{model['id']}/quotes",
        json={"productId": product["id"], "contract": CONTRACT},
        headers=headers,
    )

    assert refused.status_code == 400
    assert refused.json()["code"] == "PRODUCT_NOT_PRICEABLE"


def test_a_model_belongs_to_its_author(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    model = trained(api, authorization, database_engine, str(uuid4()))
    other = authorization(USE, subject=str(uuid4()))
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=other).json()

    refused = api.post(
        f"{ROUTE}/pricing-models/{model['id']}/quotes",
        json={"productId": product["id"], "contract": CONTRACT},
        headers=other,
    )

    assert refused.status_code == 404
    assert api.get(f"{ROUTE}/pricing-models", headers=other).json() == []


def test_an_unknown_variable_is_refused(api: TestClient, authorization: Authorization) -> None:
    refused = api.post(
        f"{ROUTE}/pricing-models",
        json={**TRAINING, "variables": ["salary"]},
        headers=authorization(USE),
    )

    assert refused.status_code == 400
    assert refused.json()["code"] == "UNKNOWN_VARIABLE"


def test_a_training_needs_at_least_one_variable(
    api: TestClient, authorization: Authorization
) -> None:
    refused = api.post(
        f"{ROUTE}/pricing-models", json={**TRAINING, "variables": []}, headers=authorization(USE)
    )

    assert refused.status_code == 400


def test_an_unknown_choice_is_refused(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=headers).json()

    refused = api.post(
        f"{ROUTE}/pricing-models/{model['id']}/quotes",
        json={"productId": product["id"], "contract": {**CONTRACT, "region": "R99"}},
        headers=headers,
    )

    assert refused.status_code == 400
    assert refused.json()["code"] == "UNKNOWN_CHOICE"


def test_the_variables_give_their_bounds_and_their_choices(
    api: TestClient, authorization: Authorization
) -> None:
    variables = api.get(f"{ROUTE}/pricing-variables", headers=authorization(USE)).json()

    by_code = {item["code"]: item for item in variables}
    assert by_code["driver_age"]["minimum"] == 18
    assert by_code["driver_age"]["options"] == []
    assert {"value": "R11", "label": "Île-de-France"} in by_code["region"]["options"]
    assert {"value": "Regular", "label": "Essence"} in by_code["fuel"]["options"]
