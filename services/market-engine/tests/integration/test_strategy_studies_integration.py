"""La robustesse des stratégies sur une vraie base (EXT-14, EXT-15, ADR-040 D2 et D3).

Historique choisi : 300 séances en dent de scie, par vagues de 40 séances, si bien qu'un réglage
trouvé sur les premières vagues peut être jugé sur les dernières. Il est marqué synthétique.
"""

from collections.abc import Callable, Iterator
from datetime import date
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine

from app.domain.synthetic_history import business_days_before
from app.services.backtest_repository import BacktestRepository
from app.services.backtest_service import BACKTEST_KIND, BacktestService
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.execution_service import ExecutionService
from app.services.history_service import ensure_history
from app.services.simulation_repository import SimulationRepository
from app.services.strategy_study_repository import StrategyStudyRepository
from app.services.strategy_study_service import (
    PATHS_KIND,
    TUNING_KIND,
    UNCERTAINTY_KIND,
    StrategyStudyService,
)
from floorlight_auth.testing import TokenFactory
from floorlight_jobs import JobRepository, JobWorker
from tests.integration.conftest import FIXED_NOW
from tests.integration.test_backtests_integration import RecordedEvents, candles

TODAY = date(2026, 10, 27)
SESSIONS = 300
DAYS = business_days_before(TODAY, SESSIONS)
SYMBOL = "KO"
WAVE = 40


def saw_closes() -> list[Decimal]:
    closes: list[Decimal] = []
    for index in range(SESSIONS):
        wave, step = divmod(index, WAVE)
        closes.append(Decimal(140 - step) if wave % 2 else Decimal(100 + step))
    return closes


@pytest.fixture(scope="module")
def saw_history(database_engine: Engine) -> Iterator[None]:
    repository = CandleRepository(database_engine)
    repository.replace_history(SYMBOL, candles(DAYS, saw_closes()), "SYNTHETIC")
    yield
    repository.replace_history(SYMBOL, [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


@pytest.fixture
def trader(token_factory: TokenFactory) -> Callable[..., dict[str, str]]:
    def header(user: UUID, permissions: tuple[str, ...] = ("strategy:run",)) -> dict[str, str]:
        claims: dict[str, Any] = {
            "sub": str(user),
            "roles": ["TRADER"],
            "permissions": list(permissions),
        }
        return {"Authorization": f"Bearer {token_factory.issue(**claims)}"}

    return header


@pytest.fixture
def worker(database_engine: Engine, redis_client: Redis) -> JobWorker:
    jobs = JobRepository(database_engine)
    trials = StrategyStudyRepository(database_engine)
    executions = ExecutionService(
        CatalogueRepository(database_engine),
        SimulationRepository(database_engine),
        ExecutionParametersService(database_engine),
    )
    backtests = BacktestService(
        jobs,
        BacktestRepository(database_engine),
        CandleRepository(database_engine),
        executions,
        trials,
        lambda: FIXED_NOW,
    )
    studies = StrategyStudyService(jobs, trials, backtests, lambda: FIXED_NOW)
    return JobWorker(
        jobs,
        RecordedEvents(redis_client),
        {
            BACKTEST_KIND: backtests.run,
            TUNING_KIND: studies.run_tuning,
            PATHS_KIND: studies.run_paths,
            UNCERTAINTY_KIND: studies.run_uncertainty,
        },
        lambda: FIXED_NOW,
    )


def tuning_body(**changes: Any) -> dict[str, Any]:
    return {
        "symbol": SYMBOL,
        "firstDay": DAYS[60].isoformat(),
        "lastDay": DAYS[-1].isoformat(),
        "initialCapital": "100000.00",
        "templateId": "moving-average-crossover",
    } | changes


def backtest_body(*strategies: dict[str, Any]) -> dict[str, Any]:
    return {
        "symbol": SYMBOL,
        "firstDay": DAYS[60].isoformat(),
        "lastDay": DAYS[-1].isoformat(),
        "initialCapital": "100000.00",
        "strategies": list(strategies),
    }


def finished(api: TestClient, worker: JobWorker, job: dict[str, Any], headers: Any) -> UUID:
    assert worker.run_once()
    answer = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=headers).json()
    assert answer["status"] == "SUCCEEDED", answer
    return UUID(answer["resultId"])


def test_tuning_keeps_a_fifth_of_the_sessions_out_of_sight(
    api: TestClient,
    saw_history: None,
    worker: JobWorker,
    trader: Callable[..., dict[str, str]],
) -> None:
    headers = trader(uuid4())

    started = api.post(
        "/api/v1/market/strategy-studies/tunings", json=tuning_body(), headers=headers
    )

    assert started.status_code == 202
    assert started.headers["Location"].endswith(started.json()["jobId"])
    study_id = finished(api, worker, started.json(), headers)
    body = api.get(f"/api/v1/market/strategy-studies/tunings/{study_id}", headers=headers).json()
    assert body["firstDay"] == DAYS[60].isoformat()
    assert body["splitDay"] == DAYS[60 + 192].isoformat()
    assert body["seen"]["sessions"] == 192
    assert body["unseen"]["sessions"] == 48
    assert body["trialsInStudy"] == body["totalTrials"] == len(body["trials"])
    assert 1 < body["totalTrials"] <= 24
    assert body["bestParameters"].keys() == {"fast", "slow"}
    assert body["trials"][0]["parameters"] == body["bestParameters"]
    assert 0 <= body["deflatedSharpe"] <= 1
    assert body["isSynthetic"] is True
    assert [source["code"] for source in body["sources"]] == ["SYNTHETIC"]
    assert "Simulation éducative" in body["disclaimer"]


def test_every_backtest_counts_as_a_trial_and_repeating_one_does_not(
    api: TestClient,
    saw_history: None,
    worker: JobWorker,
    trader: Callable[..., dict[str, str]],
) -> None:
    """Essayer dix fois le même réglage n'est pas en essayer dix : seuls les réglages distincts
    comptent. Un réglage que la grille n'essaie pas s'ajoute au total."""
    headers = trader(uuid4())
    first = api.post(
        "/api/v1/market/strategy-studies/tunings", json=tuning_body(), headers=headers
    ).json()
    study_id = finished(api, worker, first, headers)
    before = api.get(f"/api/v1/market/strategy-studies/tunings/{study_id}", headers=headers).json()

    before_best = before["bestParameters"]
    outside_grid = {
        "templateId": "moving-average-crossover",
        "parameters": {"fast": 13, "slow": 47},
    }
    already_on_the_grid = {"templateId": "moving-average-crossover", "parameters": before_best}
    for strategy in (outside_grid, outside_grid, already_on_the_grid):
        job = api.post(
            "/api/v1/market/backtests", json=backtest_body(strategy), headers=headers
        ).json()
        finished(api, worker, job, headers)
    second = api.post(
        "/api/v1/market/strategy-studies/tunings", json=tuning_body(), headers=headers
    ).json()
    study_id = finished(api, worker, second, headers)
    after = api.get(f"/api/v1/market/strategy-studies/tunings/{study_id}", headers=headers).json()

    assert after["totalTrials"] == before["totalTrials"] + 1
    assert after["trialsInStudy"] == before["trialsInStudy"]


def test_the_trials_of_someone_else_do_not_count(
    api: TestClient,
    saw_history: None,
    worker: JobWorker,
    trader: Callable[..., dict[str, str]],
) -> None:
    alice, bob = trader(uuid4()), trader(uuid4())
    for headers in (alice, bob):
        job = api.post(
            "/api/v1/market/strategy-studies/tunings", json=tuning_body(), headers=headers
        ).json()
        study_id = finished(api, worker, job, headers)
        body = api.get(
            f"/api/v1/market/strategy-studies/tunings/{study_id}", headers=headers
        ).json()
        assert body["totalTrials"] == body["trialsInStudy"]


def test_the_fan_is_reproducible_and_uses_the_same_execution_model(
    api: TestClient,
    saw_history: None,
    worker: JobWorker,
    trader: Callable[..., dict[str, str]],
) -> None:
    headers = trader(uuid4())
    job = api.post(
        "/api/v1/market/backtests",
        json=backtest_body({"templateId": "buy-and-hold"}),
        headers=headers,
    ).json()
    backtest_id = finished(api, worker, job, headers)

    studies = []
    for _ in range(2):
        started = api.post(
            "/api/v1/market/strategy-studies/paths",
            json={"backtestId": str(backtest_id), "strategyKey": "s1"},
            headers=headers,
        )
        assert started.status_code == 202
        study_id = finished(api, worker, started.json(), headers)
        studies.append(
            api.get(f"/api/v1/market/strategy-studies/paths/{study_id}", headers=headers).json()
        )

    first, second = studies
    assert first["high"] == second["high"]
    assert first["paths"] == 200
    assert len(first["days"]) == len(first["low"]) == len(first["actual"]) == SESSIONS - 60
    assert all(
        low <= median <= high
        for low, median, high in zip(first["low"], first["median"], first["high"], strict=True)
    )
    assert sum(bar["share"] for bar in first["returns"]) == pytest.approx(1)
    assert sum(bar["share"] for bar in first["drawdowns"]) == pytest.approx(1)
    assert 0 <= first["actualRank"] <= 1
    assert "chemins sur dix" in first["sentence"]
    assert [source["code"] for source in first["sources"]] == ["SYNTHETIC"]


def test_the_uncertainty_test_gives_a_verdict_from_every_angle_reproducibly(
    api: TestClient,
    saw_history: None,
    worker: JobWorker,
    trader: Callable[..., dict[str, str]],
) -> None:
    headers = trader(uuid4())
    job = api.post(
        "/api/v1/market/backtests",
        json=backtest_body({"templateId": "momentum", "parameters": {"period": 20}}),
        headers=headers,
    ).json()
    backtest_id = finished(api, worker, job, headers)

    studies = []
    for _ in range(2):
        started = api.post(
            "/api/v1/market/strategy-studies/uncertainty",
            json={"backtestId": str(backtest_id), "strategyKey": "s1"},
            headers=headers,
        )
        assert started.status_code == 202
        study_id = finished(api, worker, started.json(), headers)
        studies.append(
            api.get(
                f"/api/v1/market/strategy-studies/uncertainty/{study_id}", headers=headers
            ).json()
        )

    first, second = studies
    assert first["percentiles"] == second["percentiles"]
    assert [(method["code"], method["isSynthetic"]) for method in first["methods"]] == [
        ("BOOTSTRAP", False),
        ("GBM", True),
        ("MERTON", True),
    ]
    assert len(first["walkForward"]) == 4
    assert [fee["multiplier"] for fee in first["fees"]] == [0.0, 1.0, 2.0, 3.0]
    # Plus de frais, jamais plus de rendement : le même modèle d'exécution
    returns = [fee["totalReturn"] for fee in first["fees"]]
    assert returns == sorted(returns, reverse=True)
    assert [neighbour["value"] for neighbour in first["neighbours"]] == [15.0, 25.0]
    assert 0 <= first["lossProbability"] <= 1
    assert first["worstShareAverage"] <= first["percentiles"][0]
    assert sum(bar["share"] for bar in first["returns"]) == pytest.approx(1)
    criteria = [criterion["label"] for criterion in first["verdict"]["criteria"]]
    assert criteria == [
        "Probabilité de perte",
        "Sous-périodes",
        "Frais doublés",
        "Réglages voisins",
    ]
    assert first["verdict"]["sentence"].startswith(("Robuste", "Fragile"))
    listed = api.get("/api/v1/market/strategy-studies", headers=headers).json()
    assert {study["kind"] for study in listed} == {"UNCERTAINTY"}


def test_the_studies_are_listed_for_their_owner_alone(
    api: TestClient,
    saw_history: None,
    worker: JobWorker,
    trader: Callable[..., dict[str, str]],
) -> None:
    owner, stranger = trader(uuid4()), trader(uuid4())
    job = api.post(
        "/api/v1/market/strategy-studies/tunings", json=tuning_body(), headers=owner
    ).json()
    study_id = finished(api, worker, job, owner)

    listed = api.get("/api/v1/market/strategy-studies", headers=owner).json()

    assert [(item["id"], item["kind"]) for item in listed] == [(str(study_id), "TUNING")]
    assert api.get("/api/v1/market/strategy-studies", headers=stranger).json() == []
    assert (
        api.get(f"/api/v1/market/strategy-studies/tunings/{study_id}", headers=stranger).status_code
        == 404
    )
    assert (
        api.get(f"/api/v1/market/strategy-studies/paths/{study_id}", headers=owner).status_code
        == 404
    )


def test_a_strategy_with_nothing_to_tune_is_refused(
    api: TestClient, saw_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    answer = api.post(
        "/api/v1/market/strategy-studies/tunings",
        json=tuning_body(templateId="buy-and-hold"),
        headers=trader(uuid4()),
    )

    assert answer.status_code == 422
    assert answer.json()["code"] == "NOTHING_TO_TUNE"


def test_a_period_outside_the_history_is_refused_before_queueing(
    api: TestClient, saw_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    answer = api.post(
        "/api/v1/market/strategy-studies/tunings",
        json=tuning_body(firstDay="1990-01-02"),
        headers=trader(uuid4()),
    )

    assert answer.status_code == 422


def test_the_paths_of_someone_elses_backtest_are_refused(
    api: TestClient,
    saw_history: None,
    worker: JobWorker,
    trader: Callable[..., dict[str, str]],
) -> None:
    owner = trader(uuid4())
    job = api.post(
        "/api/v1/market/backtests",
        json=backtest_body({"templateId": "buy-and-hold"}),
        headers=owner,
    ).json()
    backtest_id = finished(api, worker, job, owner)

    answer = api.post(
        "/api/v1/market/strategy-studies/paths",
        json={"backtestId": str(backtest_id), "strategyKey": "s1"},
        headers=trader(uuid4()),
    )

    assert answer.status_code == 404


def test_robustness_needs_the_strategy_permission(
    api: TestClient, trader: Callable[..., dict[str, str]]
) -> None:
    answer = api.get("/api/v1/market/strategy-studies", headers=trader(uuid4(), ("market:read",)))

    assert answer.status_code == 403
