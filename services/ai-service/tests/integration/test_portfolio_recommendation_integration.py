"""Recommandations de bout en bout : demande, job, lecture par le seul propriétaire (IA-PRD-02)."""

from collections.abc import Callable
from datetime import timedelta
from decimal import Decimal
from types import SimpleNamespace
from typing import cast
from uuid import UUID, uuid4

import numpy as np
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.api.dependencies import get_portfolio_holdings
from app.domain.portfolio_recommendation import (
    Holding,
    HoldingsUnavailableError,
    PortfolioHoldings,
    PortfolioNotFoundError,
)
from app.domain.training_data import DailySeries, SeriesNotFoundError
from app.ml.model_store import MlflowModelStore
from app.services.asset_score_service import AssetScore
from app.services.portfolio_recommendation_repository import PortfolioRecommendationRepository
from app.services.portfolio_recommendation_service import (
    PORTFOLIO_RECOMMENDATION_KIND,
    PortfolioRecommendationService,
)
from floorlight_jobs import JobRepository, JobStatus, JobWorker
from tests.integration.conftest import FIXED_NOW, SYNTHETIC_SOURCE, business_days
from tests.integration.test_trend_integration import RecordedEvents

Authorization = Callable[..., dict[str, str]]
PORTFOLIO = uuid4()
SESSIONS = 505


class FakeHoldings:
    def __init__(self, lines: list[Holding]) -> None:
        self.lines = lines

    def holdings(self, portfolio_id: UUID, owner_id: UUID) -> PortfolioHoldings:
        if portfolio_id != PORTFOLIO:
            raise PortfolioNotFoundError(str(portfolio_id))
        return PortfolioHoldings(PORTFOLIO, "USD", Decimal(1000), self.lines, True)


class DownHoldings:
    def holdings(self, portfolio_id: UUID, owner_id: UUID) -> PortfolioHoldings:
        raise HoldingsUnavailableError("ConnectError")


class TwoAssets:
    """Un actif calme et un actif trois fois plus agité, indépendants."""

    def __init__(self, sessions: int = SESSIONS) -> None:
        self.days = business_days(FIXED_NOW.date() - timedelta(days=1), sessions)
        generator = np.random.default_rng(11)
        self.returns = {
            "CALM": generator.normal(0.0002, 0.005, sessions),
            "WILD": generator.normal(0.0002, 0.015, sessions),
        }

    def daily_series(self, symbol: str, sessions: int) -> DailySeries:
        if symbol not in self.returns:
            raise SeriesNotFoundError(symbol)
        closes = [float(value) for value in 100 * np.exp(np.cumsum(self.returns[symbol]))]
        count = len(self.days)
        return DailySeries(
            symbol=symbol,
            asset_class="EQUITY",
            currency="USD",
            days=self.days,
            closes=closes,
            volumes=[1000.0] * count,
            sources=["SYNTHETIC"] * count,
            observed=[False] * count,
            source_infos=[SYNTHETIC_SOURCE],
        )


class NoScores:
    def score_if_trained(self, symbol: str) -> AssetScore | None:
        return None


class FixedScores:
    """WILD rapporte plus sur le papier : Markowitz doit lui donner plus que la parité."""

    def score_if_trained(self, symbol: str) -> AssetScore | None:
        model = SimpleNamespace(
            version=3, scores=SimpleNamespace(return_error=0.05, return_baseline_error=0.04)
        )
        expected = 0.05 if symbol == "WILD" else 0.0
        return cast(
            AssetScore,
            SimpleNamespace(expected_return=expected, horizon_sessions=20, model=model),
        )


TWO_LINES = [Holding("CALM", Decimal(3000)), Holding("WILD", Decimal(7000))]


def run_job(
    engine: Engine,
    store: MlflowModelStore,
    holdings: FakeHoldings,
    history: TwoAssets,
    scores: NoScores | FixedScores,
) -> JobStatus:
    jobs = JobRepository(engine)
    service = PortfolioRecommendationService(
        jobs,
        holdings,
        history,
        scores,
        store,
        PortfolioRecommendationRepository(engine),
        lambda: FIXED_NOW,
    )
    worker = JobWorker(
        jobs,
        RecordedEvents(),
        {PORTFOLIO_RECOMMENDATION_KIND: service.run},
        lambda: FIXED_NOW,
    )
    finished = worker.run_once()
    assert finished is not None
    return finished.status


@pytest.fixture
def app_with_holdings(api: TestClient) -> FastAPI:
    application = cast(FastAPI, api.app)
    application.dependency_overrides[get_portfolio_holdings] = lambda: FakeHoldings(TWO_LINES)
    return application


def start(api: TestClient, authorization: Authorization) -> None:
    started = api.post(
        "/api/v1/ai/portfolio-recommendations",
        json={"portfolioId": str(PORTFOLIO)},
        headers=authorization(),
    )
    assert started.status_code == 202, started.text


def latest(api: TestClient, headers: dict[str, str]) -> dict[str, object] | None:
    response = api.get(
        "/api/v1/ai/portfolio-recommendations",
        params={"portfolioId": str(PORTFOLIO)},
        headers=headers,
    )
    assert response.status_code == 200, response.text
    recommendation: dict[str, object] | None = response.json()["recommendation"]
    return recommendation


def test_a_proposal_lowers_the_risk_and_tells_the_past(
    api: TestClient,
    app_with_holdings: FastAPI,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    headers = authorization()
    assert latest(api, headers) is None
    start(api, authorization)

    status = run_job(
        database_engine, model_store, FakeHoldings(TWO_LINES), TwoAssets(), FixedScores()
    )

    assert status == JobStatus.SUCCEEDED
    body = latest(api, headers)
    assert body is not None
    proposals = cast(list[dict[str, object]], body["proposals"])
    methods = [cast(dict[str, object], item["allocation"])["method"] for item in proposals]
    assert methods == ["RISK_PARITY", "MARKOWITZ_ML"]
    parity = cast(dict[str, object], proposals[0]["allocation"])
    current = cast(dict[str, float], body["current"])
    assert cast(float, parity["volatility"]) < current["volatility"]
    lines = cast(list[dict[str, object]], proposals[0]["lines"])
    calm = next(line for line in lines if line["symbol"] == "CALM")
    assert cast(float, calm["targetWeight"]) > cast(float, calm["currentWeight"])
    assert "sa part monte" in cast(str, calm["sentence"])
    assert body["returnModelVersion"] == 3
    assert body["returnModelBeatsBaseline"] is False
    assert body["hasSyntheticDays"] is True
    assert cast(int, body["pastSessions"]) >= 200
    past = {item["method"] for item in cast(list[dict[str, object]], body["pastResults"])}
    assert past == {"CURRENT", "EQUAL_WEIGHT", "RISK_PARITY"}
    assert "pas un conseil" in cast(str, body["disclaimer"])
    change = cast(dict[str, object], proposals[0]["riskChange"])
    risk_lines = cast(list[dict[str, float]], change["lines"])
    explained = sum(line["contribution"] for line in risk_lines)
    assert explained == pytest.approx(cast(float, parity["volatility"]) - current["volatility"])
    assert cast(str, change["sentence"]).startswith("Le risque baisse de")
    mine = api.get("/api/v1/ai/portfolio-recommendations/mine", headers=headers).json()
    assert [item["id"] for item in mine] == [body["id"]]
    assert len(mine[0]["proposals"]) == 2


def test_without_a_return_model_only_risk_parity_is_proposed(
    api: TestClient,
    app_with_holdings: FastAPI,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(api, authorization)

    run_job(database_engine, model_store, FakeHoldings(TWO_LINES), TwoAssets(), NoScores())

    body = latest(api, authorization())
    assert body is not None
    assert len(cast(list[object], body["proposals"])) == 1
    assert cast(dict[str, object], body["current"])["expectedReturn"] is None
    assert body["returnModelVersion"] is None


def test_a_recommendation_is_read_only_by_its_owner(
    api: TestClient,
    app_with_holdings: FastAPI,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(api, authorization)
    run_job(database_engine, model_store, FakeHoldings(TWO_LINES), TwoAssets(), NoScores())

    assert latest(api, authorization(subject=str(uuid4()))) is None


def test_one_line_or_a_short_history_is_explained(
    api: TestClient,
    app_with_holdings: FastAPI,
    authorization: Authorization,
    database_engine: Engine,
    model_store: MlflowModelStore,
) -> None:
    start(api, authorization)
    one_line = FakeHoldings(TWO_LINES[:1])
    assert (
        run_job(database_engine, model_store, one_line, TwoAssets(), NoScores()) == JobStatus.FAILED
    )
    start(api, authorization)
    assert (
        run_job(database_engine, model_store, FakeHoldings(TWO_LINES), TwoAssets(30), NoScores())
        == JobStatus.FAILED
    )


def test_an_unknown_or_unreachable_portfolio_is_refused(
    api: TestClient, app_with_holdings: FastAPI, authorization: Authorization
) -> None:
    unknown = api.post(
        "/api/v1/ai/portfolio-recommendations",
        json={"portfolioId": str(uuid4())},
        headers=authorization(),
    )
    assert unknown.status_code == 404

    app_with_holdings.dependency_overrides[get_portfolio_holdings] = DownHoldings
    down = api.post(
        "/api/v1/ai/portfolio-recommendations",
        json={"portfolioId": str(PORTFOLIO)},
        headers=authorization(),
    )
    assert down.status_code == 503


def test_the_service_checks_the_permission(
    api: TestClient, app_with_holdings: FastAPI, authorization: Authorization
) -> None:
    refused = api.post(
        "/api/v1/ai/portfolio-recommendations",
        json={"portfolioId": str(PORTFOLIO)},
        headers=authorization("market:read"),
    )
    assert refused.status_code == 403
