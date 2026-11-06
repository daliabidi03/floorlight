"""Tarifer de bout en bout (ACT-01) : entraîner, comparer, calculer une prime expliquée."""

from collections.abc import Callable
from typing import Any
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.ml.model_store import TrainingRecord
from app.services import claim_service, pricing_service
from app.services.claim_service import CLAIM_TRAINING_KIND, ClaimService
from app.services.pricing_repository import ClaimModelRepository, PricingRepository
from app.services.pricing_service import PRICING_TRAINING_KIND, PricingService
from app.services.product_repository import ProductRepository
from app.services.product_service import ProductService
from app.services.study_repository import StudyRepository
from app.services.study_service import RESERVING_KIND, RUIN_KIND, StudyService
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
    claim_service.fitted_claim_model.cache_clear()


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


def margins_of(
    api: TestClient,
    headers: dict[str, str],
    model: dict[str, Any],
    product: dict[str, Any],
    **extra: str | float,
) -> dict[str, Any]:
    answer = api.get(
        f"{ROUTE}/margins",
        params={"modelId": model["id"], "productId": product["id"], **extra},
        headers=headers,
    )
    assert answer.status_code == 200
    report: dict[str, Any] = answer.json()
    return report


def test_the_margin_of_a_product_follows_its_loadings(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=headers).json()

    report = margins_of(api, headers, model, product)

    # Chargements de 30 % : le tarif prévoit 70 % de sinistres
    assert report["current"]["lossRatio"] == pytest.approx(0.70)
    assert report["current"]["margin"] > 0
    assert report["simulated"] == report["current"]
    assert report["segmentLabel"] == "Zone"
    assert len(report["segments"]) == 6
    total = sum(item["current"]["premiums"] for item in report["segments"])
    assert total == pytest.approx(report["current"]["premiums"])


def test_a_higher_tariff_raises_the_margin_and_lowers_the_ratio(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=headers).json()

    report = margins_of(api, headers, model, product, rateChange=0.10)

    current, simulated = report["current"], report["simulated"]
    assert simulated["premiums"] == pytest.approx(current["premiums"] * 1.10)
    assert simulated["expectedClaims"] == pytest.approx(current["expectedClaims"])
    assert simulated["lossRatio"] == pytest.approx(0.70 / 1.10)


def test_a_higher_deductible_lowers_the_claims_only(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=headers).json()

    report = margins_of(api, headers, model, product, deductible=500)

    current, simulated = report["current"], report["simulated"]
    assert simulated["premiums"] == pytest.approx(current["premiums"])
    assert simulated["expectedClaims"] < current["expectedClaims"]
    assert simulated["observedClaims"] < current["observedClaims"]


@pytest.mark.parametrize("segment", ["DRIVER_AGE", "BONUS_MALUS", "VEHICLE_AGE", "FUEL", "REGION"])
def test_every_segment_adds_up(
    api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    segment: str,
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = trained(api, authorization, database_engine, subject)
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=headers).json()

    report = margins_of(api, headers, model, product, segment=segment)

    assert sum(item["current"]["exposure"] for item in report["segments"]) == pytest.approx(
        report["current"]["exposure"]
    )
    assert all(item["value"] != "nan" for item in report["segments"])


def test_a_tariff_change_outside_its_bounds_is_refused(
    api: TestClient, authorization: Authorization
) -> None:
    refused = api.get(
        f"{ROUTE}/margins",
        params={"modelId": str(uuid4()), "productId": str(uuid4()), "rateChange": 3},
        headers=authorization(USE),
    )

    assert refused.status_code == 400


CLAIM_TRAINING = {
    "name": "Sinistres logistique",
    "algorithm": "LOGISTIC",
    "variables": ["bonus_malus", "driver_age"],
}


def claim_model_of(
    api: TestClient, authorization: Authorization, engine: Engine, subject: str
) -> dict[str, Any]:
    headers = authorization(USE, subject=subject)
    started = api.post(f"{ROUTE}/claim-models", json=CLAIM_TRAINING, headers=headers)
    assert started.status_code == 202
    worker = JobWorker(
        JobRepository(engine),
        RecordedEvents(),
        {
            CLAIM_TRAINING_KIND: ClaimService(
                JobRepository(engine),
                ClaimModelRepository(engine),
                FakeStore(),
                lambda: FIXED_NOW,
            ).run
        },
        lambda: FIXED_NOW,
    )
    finished = worker.run_once()
    assert finished is not None
    assert finished.status is JobStatus.SUCCEEDED
    models: list[dict[str, Any]] = api.get(f"{ROUTE}/claim-models", headers=headers).json()
    return models[0]


def test_a_claim_model_is_compared_to_the_reference(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    model = claim_model_of(api, authorization, database_engine, str(uuid4()))

    assert model["reference"]["auc"] == 0.5
    assert model["measures"]["auc"] > 0.5
    assert model["measures"]["brier"] <= model["reference"]["brier"]
    assert len(model["measures"]["predicted"]) == 10
    assert model["algorithmLabel"] == "Régression logistique"


def test_a_probability_is_explained_and_has_its_interval(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    model = claim_model_of(api, authorization, database_engine, subject)

    answer = api.post(
        f"{ROUTE}/claim-models/{model['id']}/probabilities",
        json={"contract": CONTRACT},
        headers=headers,
    )

    assert answer.status_code == 200
    result = answer.json()
    assert 0 < result["low"] < result["probability"] < result["high"] < 1
    explanation = result["explanation"]
    shares = sum(item["contribution"] for item in explanation["contributions"])
    assert shares == pytest.approx(explanation["output"] - explanation["baseValue"], rel=1e-6)
    assert explanation["sentence"].startswith("Ce contrat est")


def test_a_claim_model_belongs_to_its_author(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    model = claim_model_of(api, authorization, database_engine, str(uuid4()))

    refused = api.post(
        f"{ROUTE}/claim-models/{model['id']}/probabilities",
        json={"contract": CONTRACT},
        headers=authorization(USE, subject=str(uuid4())),
    )

    assert refused.status_code == 404


def run_study(engine: Engine, kind: str) -> Job:
    jobs = JobRepository(engine)
    products = ProductService(ProductRepository(engine), lambda: FIXED_NOW)
    service = StudyService(jobs, StudyRepository(engine), products, lambda: FIXED_NOW)
    handlers = {RESERVING_KIND: service.run_reserving, RUIN_KIND: service.run_ruin}
    worker = JobWorker(jobs, RecordedEvents(), {kind: handlers[kind]}, lambda: FIXED_NOW)
    finished = worker.run_once()
    assert finished is not None
    return finished


def test_a_reserving_study_compares_the_methods_and_stays_available(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    headers = authorization(USE)
    started = api.post(f"{ROUTE}/reserving-studies", json={"triangleCode": "RAA"}, headers=headers)
    assert started.status_code == 202
    assert run_study(database_engine, RESERVING_KIND).status is JobStatus.SUCCEEDED

    study = api.get(f"{ROUTE}/reserving-studies", headers=headers).json()[0]

    assert study["totalReserve"] == pytest.approx(52_135.23, abs=1)
    assert study["totalMackError"] > 0
    assert study["totalFerguson"] > 0
    assert len(study["lines"]) == 10
    assert study["values"][0][0] == 5012
    assert study["values"][9][1] is None
    assert study["isSynthetic"] is False


def test_the_synthetic_triangle_says_what_it_is(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    headers = authorization(USE)
    api.post(
        f"{ROUTE}/reserving-studies",
        json={"triangleCode": "SYNTHETIC", "aPriori": 12000},
        headers=headers,
    )
    assert run_study(database_engine, RESERVING_KIND).status is JobStatus.SUCCEEDED

    study = api.get(f"{ROUTE}/reserving-studies", headers=headers).json()[0]

    assert study["isSynthetic"] is True
    assert study["aPriori"] == 12000
    assert study["isAPrioriGiven"] is True


def test_a_ruin_simulation_uses_the_terms_of_the_product(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    product = api.post(
        f"{ROUTE}/products", json={**PRODUCT, "deductible": "150.00"}, headers=headers
    ).json()
    request = {
        "productId": product["id"],
        "contracts": 1000,
        "frequency": 0.08,
        "meanCost": 2000,
        "costVariation": 2,
        "premium": 250,
        "capital": 50000,
        "years": 3,
        "simulations": 1000,
    }

    started = api.post(f"{ROUTE}/ruin-simulations", json=request, headers=headers)
    assert started.status_code == 202
    assert run_study(database_engine, RUIN_KIND).status is JobStatus.SUCCEEDED

    study = api.get(f"{ROUTE}/ruin-simulations", headers=headers).json()[0]

    assert study["currency"] == "EUR"
    assert study["assumptions"]["deductible"] == 150
    assert study["assumptions"]["expenseLoading"] == 0.25
    result = study["result"]
    assert result["ruinLow"] <= result["ruinProbability"] <= result["ruinHigh"]
    assert result["netPremium"] == pytest.approx(1000 * 250 * 0.75)
    assert len(result["surplus"]) == 3


def test_a_ruin_simulation_refuses_the_product_of_someone_else(
    api: TestClient, authorization: Authorization
) -> None:
    product = api.post(f"{ROUTE}/products", json=PRODUCT, headers=authorization(USE)).json()

    refused = api.post(
        f"{ROUTE}/ruin-simulations",
        json={
            "productId": product["id"],
            "contracts": 1000,
            "frequency": 0.08,
            "meanCost": 2000,
            "costVariation": 2,
            "premium": 250,
            "capital": 0,
            "years": 1,
        },
        headers=authorization(USE, subject=str(uuid4())),
    )

    assert refused.status_code == 404


def test_every_study_reaches_my_analyses(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    subject = str(uuid4())
    headers = authorization(USE, subject=subject)
    trained(api, authorization, database_engine, subject)
    api.post(f"{ROUTE}/reserving-studies", json={"triangleCode": "UKMOTOR"}, headers=headers)
    assert run_study(database_engine, RESERVING_KIND).status is JobStatus.SUCCEEDED

    studies = api.get(f"{ROUTE}/studies", headers=headers).json()

    assert {item["tab"] for item in studies} == {"pricing", "reserving"}
    assert api.get(f"{ROUTE}/studies", headers=authorization(USE)).json() == []


def test_the_triangles_say_their_source(api: TestClient, authorization: Authorization) -> None:
    triangles = api.get(f"{ROUTE}/triangles", headers=authorization(USE)).json()

    assert [item["code"] for item in triangles] == ["RAA", "GENINS", "UKMOTOR", "SYNTHETIC"]
    assert all(item["source"] for item in triangles)
    assert [item["isSynthetic"] for item in triangles] == [False, False, False, True]


def test_the_administration_finds_the_results_of_everyone(
    api: TestClient, authorization: Authorization, database_engine: Engine
) -> None:
    trained(api, authorization, database_engine, str(uuid4()))
    claim_model_of(api, authorization, database_engine, str(uuid4()))
    api.post(
        f"{ROUTE}/reserving-studies", json={"triangleCode": "UKMOTOR"}, headers=authorization(USE)
    )
    assert run_study(database_engine, RESERVING_KIND).status is JobStatus.SUCCEEDED
    route = "/api/v1/risk-lab/admin/results"
    headers = authorization("results:read")

    found = api.get(route, headers=headers).json()
    searched = api.get(route, params={"query": "tarif"}, headers=headers).json()

    assert {item["kindLabel"] for item in found} == {"Tarif", "Sinistralité", "Provisionnement"}
    assert [item["name"] for item in searched] == ["Tarif GLM"]
    assert api.get(route, headers=authorization(USE)).status_code == 403
