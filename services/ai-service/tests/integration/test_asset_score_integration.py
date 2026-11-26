"""Score des actifs de bout en bout : entraînement, notes, versions, audit (IA-PRD-04, ADM-07)."""

from collections.abc import Callable, Iterator

import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.api.dependencies import get_asset_scores, get_market_history
from app.domain.asset_scores import SCORE_BASKET
from app.domain.training_data import DailySeries, SeriesNotFoundError
from app.ml.model_store import MlflowModelStore
from app.services.asset_score_repository import AssetScoreRepository
from app.services.asset_score_service import AssetScoreService
from app.services.asset_score_training_service import (
    ASSET_SCORE_TRAINING_KIND,
    AssetScoreTrainingService,
)
from floorlight_jobs import JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW, SYNTHETIC_SOURCE, business_days
from tests.integration.test_trend_integration import RecordedEvents

SESSIONS = 900
ADMIN_PERMISSIONS = ("ai:use", "ai_model:manage")
Authorization = Callable[..., dict[str, str]]


class BasketHistory:
    """Une série par instrument du panier, de volatilités différentes, tirée avec une graine."""

    def __init__(self, known: tuple[str, ...]) -> None:
        self.known = known
        self.days = business_days(FIXED_NOW.date(), SESSIONS)

    def daily_series(self, symbol: str, sessions: int) -> DailySeries:
        if symbol not in self.known:
            raise SeriesNotFoundError(symbol)
        index = self.known.index(symbol)
        generator = np.random.default_rng(index)
        returns = generator.normal(0.0002, 0.006 + 0.003 * index, SESSIONS)
        closes = [float(value) for value in 100 * np.exp(np.cumsum(returns))]
        volumes = [float(value) for value in generator.integers(800, 1_200, SESSIONS)]
        count = min(sessions, SESSIONS)
        return DailySeries(
            symbol=symbol,
            asset_class="EQUITY",
            currency="USD",
            days=self.days[-count:],
            closes=closes[-count:],
            volumes=volumes[-count:],
            sources=["SYNTHETIC"] * count,
            observed=[False] * count,
            source_infos=[SYNTHETIC_SOURCE],
        )


@pytest.fixture
def basket() -> BasketHistory:
    return BasketHistory(SCORE_BASKET[:4])


@pytest.fixture
def score_api(
    integration_app: FastAPI,
    basket: BasketHistory,
    model_store: MlflowModelStore,
    database_engine: Engine,
) -> Iterator[TestClient]:
    scores = AssetScoreService(
        basket, model_store, AssetScoreRepository(database_engine), lambda: FIXED_NOW
    )
    integration_app.dependency_overrides[get_market_history] = lambda: basket
    integration_app.dependency_overrides[get_asset_scores] = lambda: scores
    with TestClient(integration_app) as client:
        yield client


def run_worker(engine: Engine, history: BasketHistory, store: MlflowModelStore) -> JobStatus:
    jobs = JobRepository(engine)
    training = AssetScoreTrainingService(
        engine, jobs, history, store, AssetScoreRepository(engine), lambda: FIXED_NOW
    )
    worker = JobWorker(
        jobs, RecordedEvents(), {ASSET_SCORE_TRAINING_KIND: training.run}, lambda: FIXED_NOW
    )
    finished = worker.run_once()
    assert finished is not None
    return finished.status


def start(api: TestClient, authorization: Authorization) -> None:
    response = api.post(
        "/api/v1/ai/asset-score-models/trainings",
        headers=authorization(*ADMIN_PERMISSIONS, role="ADMIN"),
    )
    assert response.status_code == 202, response.text


def test_no_version_gives_no_score_rather_than_an_invented_one(
    score_api: TestClient, authorization: Authorization, basket: BasketHistory
) -> None:
    symbol = basket.known[0]

    response = score_api.get(f"/api/v1/ai/asset-scores/{symbol}", headers=authorization())

    assert response.status_code == 200
    assert response.json() == {"symbol": symbol, "score": None}


def test_training_scores_an_instrument_and_says_how_it_compares_to_the_baselines(
    score_api: TestClient,
    authorization: Authorization,
    basket: BasketHistory,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(score_api, authorization)
    assert run_worker(database_engine, basket, model_store) == JobStatus.SUCCEEDED

    calm = score_api.get(f"/api/v1/ai/asset-scores/{basket.known[0]}", headers=authorization())
    wild = score_api.get(f"/api/v1/ai/asset-scores/{basket.known[3]}", headers=authorization())

    assert calm.status_code == 200, calm.text
    score = calm.json()["score"]
    assert 0 <= score["riskScore"] <= 100
    assert 0 <= score["performanceScore"] <= 100
    assert score["lowerChange"] < score["expectedChange"] < score["upperChange"]
    assert score["isInBasket"] is True
    assert score["hasSyntheticDays"] is True
    assert score["disclaimer"].startswith("Simulation éducative")
    assert score["model"]["version"] == 1
    assert score["model"]["isActive"] is True
    assert score["model"]["symbols"] == list(basket.known)
    risk = score["riskExplanation"]
    total = risk["baseValue"] + sum(item["contribution"] for item in risk["contributions"])
    assert total == pytest.approx(risk["prediction"], abs=1e-4)
    assert risk["sentence"]
    assert wild.json()["score"]["riskScore"] > score["riskScore"]


def test_a_score_is_kept_as_shown_and_cannot_be_kept_without_a_model(
    score_api: TestClient,
    authorization: Authorization,
    basket: BasketHistory,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    symbol = basket.known[0]
    request = {"symbol": symbol, "kind": "ASSET_SCORE"}

    refused = score_api.post("/api/v1/ai/asset-analyses", json=request, headers=authorization())
    start(score_api, authorization)
    assert run_worker(database_engine, basket, model_store) == JobStatus.SUCCEEDED
    kept = score_api.post("/api/v1/ai/asset-analyses", json=request, headers=authorization())

    assert (refused.status_code, refused.json()["code"]) == (404, "NO_ASSET_SCORE")
    assert kept.status_code == 201, kept.text
    assert kept.json()["marketSignals"] is None
    assert kept.json()["assetScore"]["symbol"] == symbol


def test_a_new_version_waits_and_activation_is_audited(
    score_api: TestClient,
    authorization: Authorization,
    basket: BasketHistory,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    # Deux entraînements sur des données différentes (un instrument de plus au second) : depuis
    # EXT-242, des données et des réglages identiques ne font plus de nouvelle version
    for history in (basket, BasketHistory(SCORE_BASKET[:5])):
        start(score_api, authorization)
        assert run_worker(database_engine, history, model_store) == JobStatus.SUCCEEDED

    versions = score_api.get("/api/v1/ai/asset-score-models", headers=admin).json()
    assert [(item["version"], item["isActive"]) for item in versions] == [(2, False), (1, True)]

    activated = score_api.post(
        f"/api/v1/ai/asset-score-models/{versions[0]['id']}/activate", headers=admin
    )

    assert activated.status_code == 200, activated.text
    assert activated.json()["isActive"] is True
    with database_engine.connect() as connection:
        actions = connection.execute(text("SELECT action FROM audit_outbox")).scalars().all()
    assert sorted(actions) == ["AI_MODEL_ACTIVATED", "AI_MODEL_TRAINED", "AI_MODEL_TRAINED"]


def test_the_same_data_and_settings_make_no_new_version(
    score_api: TestClient,
    authorization: Authorization,
    basket: BasketHistory,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    """EXT-242 : 136 versions identiques s'étaient accumulées, une à chaque série de parcours."""
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    for _ in range(3):
        start(score_api, authorization)
        assert run_worker(database_engine, basket, model_store) == JobStatus.SUCCEEDED

    versions = score_api.get("/api/v1/ai/asset-score-models", headers=admin).json()
    assert [(item["version"], item["isActive"]) for item in versions] == [(1, True)]
    with database_engine.connect() as connection:
        actions = connection.execute(text("SELECT action FROM audit_outbox")).scalars().all()
    assert actions == ["AI_MODEL_TRAINED"]


def test_only_the_active_version_and_three_older_ones_are_listed(
    score_api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    """EXT-242 : 136 versions sur 14 pages ; l'active et 3 anciennes au plus restent listées, les
    autres sont archivées, jamais supprimées."""
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN")
    # Six entraînements sur des paniers différents : six versions, la première active
    for size in range(4, 10):
        start(score_api, authorization)
        assert (
            run_worker(database_engine, BasketHistory(SCORE_BASKET[:size]), model_store)
            == JobStatus.SUCCEEDED
        )

    versions = score_api.get("/api/v1/ai/asset-score-models", headers=admin).json()
    assert [(item["version"], item["isActive"]) for item in versions] == [
        (6, False),
        (5, False),
        (4, False),
        (1, True),
    ]
    with database_engine.connect() as connection:
        kept = connection.execute(text("SELECT count(*) FROM asset_score_models")).scalar_one()
    assert kept == 6


def test_a_basket_too_small_fails_with_an_explanation(
    score_api: TestClient,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(score_api, authorization)

    status = run_worker(database_engine, BasketHistory(SCORE_BASKET[:2]), model_store)

    assert status == JobStatus.FAILED


def test_an_unknown_version_and_permissions_are_refused(
    score_api: TestClient, authorization: Authorization
) -> None:
    admin = authorization(*ADMIN_PERMISSIONS, role="ADMIN")

    missing = score_api.post(
        "/api/v1/ai/asset-score-models/00000000-0000-0000-0000-000000000000/activate",
        headers=admin,
    )
    refused = score_api.get("/api/v1/ai/asset-score-models", headers=authorization())

    assert (missing.status_code, missing.json()["code"]) == (404, "ASSET_SCORE_MODEL_NOT_FOUND")
    assert refused.status_code == 403
