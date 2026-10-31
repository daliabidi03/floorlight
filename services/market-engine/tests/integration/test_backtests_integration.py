"""Backtests sur une vraie base et un vrai Redis (ANA-03 à ANA-05, UI-09 ; ADR-002 D8, ADR-021).

Historique choisi : 120 séances de Coca-Cola (KO) jusqu'au lundi 26/10/2026, ouverture égale à la
clôture de la veille ; JPM n'a qu'une séance par semaine (dix lundis) : trop peu de séances.
"""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine

from app.domain.candles import Candle
from app.domain.synthetic_history import business_days_before
from app.services.backtest_repository import BacktestRepository
from app.services.backtest_service import BACKTEST_KIND, BacktestService
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.execution_service import ExecutionService
from app.services.history_service import ensure_history
from app.services.simulation_repository import SimulationRepository
from floorlight_auth.testing import TokenFactory
from floorlight_jobs import Job, JobRepository, JobWorker, RedisJobEvents, job_event
from tests.integration.conftest import FIXED_NOW

TODAY = date(2026, 10, 27)
SESSIONS = 120
KO_DAYS = business_days_before(TODAY, SESSIONS)
JPM_DAYS = [day for day in business_days_before(TODAY, 50) if day.weekday() == 0]
FOUR_STRATEGIES = [
    {"templateId": "buy-and-hold"},
    {"templateId": "moving-average-crossover", "parameters": {"fast": 5, "slow": 20}},
    {"templateId": "rsi-reversal", "parameters": {"period": 7}},
    {"templateId": "momentum", "parameters": {"period": 10}},
]


def zigzag_closes() -> list[Decimal]:
    """Trois vagues de 40 séances : hausse de 100 à 139, baisse, puis nouvelle hausse."""
    closes: list[Decimal] = []
    for index in range(SESSIONS):
        wave, step = divmod(index, 40)
        closes.append(Decimal(139 - step) if wave == 1 else Decimal(100 + step))
    return closes


def candles(days: list[date], closes: list[Decimal]) -> list[Candle]:
    opens = [closes[0], *closes[:-1]]
    return [
        Candle(
            open_time=datetime(day.year, day.month, day.day, tzinfo=UTC),
            open=open_,
            high=max(open_, close),
            low=min(open_, close),
            close=close,
            volume=1_000_000,
        )
        for day, open_, close in zip(days, opens, closes, strict=True)
    ]


@pytest.fixture(scope="module")
def chosen_history(database_engine: Engine) -> Iterator[None]:
    repository = CandleRepository(database_engine)
    repository.replace_history("KO", candles(KO_DAYS, zigzag_closes()), "SYNTHETIC")
    repository.replace_history(
        "JPM", candles(JPM_DAYS, [Decimal(300)] * len(JPM_DAYS)), "SYNTHETIC"
    )
    yield
    for symbol in ("KO", "JPM"):
        repository.replace_history(symbol, [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


@pytest.fixture
def trader(token_factory: TokenFactory) -> Callable[..., dict[str, str]]:
    def header(
        user: UUID | None = None, permissions: tuple[str, ...] = ("strategy:run",)
    ) -> dict[str, str]:
        claims: dict[str, Any] = {"roles": ["TRADER"], "permissions": list(permissions)}
        if user is not None:
            claims["sub"] = str(user)
        return {"Authorization": f"Bearer {token_factory.issue(**claims)}"}

    return header


class RecordedEvents:
    """Publie sur le vrai Redis, comme `market-jobs`, et garde chaque message publié."""

    def __init__(self, redis_client: Redis) -> None:
        self.redis_events = RedisJobEvents(redis_client, "market-engine")
        self.messages: list[dict[str, object]] = []

    def publish(self, job: Job) -> None:
        self.redis_events.publish(job)
        self.messages.append(job_event("market-engine", job))


@pytest.fixture
def events(redis_client: Redis) -> RecordedEvents:
    return RecordedEvents(redis_client)


@pytest.fixture
def worker(database_engine: Engine, events: RecordedEvents) -> JobWorker:
    """Le worker de `market-jobs`, branché sur la même base et le même Redis."""
    jobs = JobRepository(database_engine)
    executions = ExecutionService(
        CatalogueRepository(database_engine),
        SimulationRepository(database_engine),
        ExecutionParametersService(database_engine),
    )
    service = BacktestService(
        jobs,
        BacktestRepository(database_engine),
        CandleRepository(database_engine),
        executions,
        lambda: FIXED_NOW,
    )
    return JobWorker(jobs, events, {BACKTEST_KIND: service.run}, lambda: FIXED_NOW)


def backtest_body(**changes: Any) -> dict[str, Any]:
    body: dict[str, Any] = {
        "symbol": "KO",
        "firstDay": KO_DAYS[30].isoformat(),
        "lastDay": KO_DAYS[-1].isoformat(),
        "initialCapital": "10000",
        "strategies": FOUR_STRATEGIES,
    }
    return body | changes


def test_the_library_lists_five_strategies(
    api: TestClient, chosen_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    response = api.get("/api/v1/market/strategy-templates", headers=trader())

    assert response.status_code == 200
    templates = response.json()
    assert [item["id"] for item in templates] == [
        "buy-and-hold",
        "moving-average-crossover",
        "rsi-reversal",
        "momentum",
        "mean-reversion",
    ]
    crossover = templates[1]
    assert crossover["parameters"][0] == {
        "name": "fast",
        "label": "Moyenne courte",
        "default": 20.0,
        "minimum": 2.0,
        "maximum": 100.0,
        "step": 1.0,
        "unit": "séances",
    }


def test_the_history_range_bounds_the_period(
    api: TestClient, chosen_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    response = api.get("/api/v1/market/instruments/KO/history-range", headers=trader())

    assert response.json() == {
        "symbol": "KO",
        "firstDay": KO_DAYS[0].isoformat(),
        "lastDay": KO_DAYS[-1].isoformat(),
        "isSynthetic": True,
    }
    index = api.get("/api/v1/market/instruments/SPX/history-range", headers=trader())
    assert index.json()["code"] == "INSTRUMENT_NOT_TRADABLE"


def test_four_strategies_are_queued_computed_followed_live_and_reopened(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
    events: RecordedEvents,
) -> None:
    owner = uuid4()
    started = api.post("/api/v1/market/backtests", json=backtest_body(), headers=trader(owner))

    assert started.status_code == 202
    job = started.json()
    assert job["status"] == "QUEUED"
    assert started.headers["Location"] == f"/api/v1/market/jobs/{job['jobId']}"

    finished = worker.run_once()
    assert finished is not None

    followed = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=trader(owner)).json()
    assert followed["status"] == "SUCCEEDED"
    assert followed["progress"] == 100
    messages = events.messages
    assert {message["ownerId"] for message in messages} == {str(owner)}
    assert messages[-1]["status"] == "SUCCEEDED"
    progress = [int(str(message["progress"])) for message in messages]
    assert progress == sorted(progress)
    assert any(str(message["message"]).startswith("Stratégie 4 sur 4") for message in messages)

    result = api.get(f"/api/v1/market/backtests/{followed['resultId']}", headers=trader(owner))
    assert result.status_code == 200
    backtest = result.json()
    assert backtest["currency"] == "USD"
    assert backtest["isSynthetic"] is True
    assert [source["code"] for source in backtest["sources"]] == ["SYNTHETIC"]
    assert backtest["riskFreeRate"] == 0.0
    assert backtest["firstDay"] == KO_DAYS[30].isoformat()
    assert [strategy["key"] for strategy in backtest["strategies"]] == ["s1", "s2", "s3", "s4"]
    hold = backtest["strategies"][0]
    assert len(hold["equity"]) == SESSIONS - 30
    [purchase] = hold["trades"]
    # Achat le lendemain de la première séance, à son ouverture (clôture de la veille)
    assert purchase["day"] == KO_DAYS[31].isoformat()
    cash = Decimal(10_000) - Decimal(purchase["notional"]) - Decimal(purchase["commission"])
    last_value = cash + Decimal(purchase["quantity"]) * zigzag_closes()[-1]
    assert Decimal(hold["equity"][-1]["value"]) == last_value.quantize(Decimal("0.01"))
    assert Decimal(hold["metrics"]["finalValue"]) == last_value

    summaries = api.get("/api/v1/market/backtests", headers=trader(owner)).json()
    assert [summary["id"] for summary in summaries] == [backtest["id"]]
    assert [outcome["name"] for outcome in summaries[0]["strategies"]] == [
        "Achat-conservation",
        "Croisement de moyennes mobiles",
        "RSI : survente et surachat",
        "Momentum",
    ]


def test_nobody_else_sees_a_job_or_its_result(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    job = api.post("/api/v1/market/backtests", json=backtest_body(), headers=trader(owner)).json()
    worker.run_once()
    result_id = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=trader(owner)).json()[
        "resultId"
    ]

    stranger = trader(uuid4())

    assert api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=stranger).status_code == 404
    assert api.get(f"/api/v1/market/backtests/{result_id}", headers=stranger).status_code == 404
    assert api.get("/api/v1/market/backtests", headers=stranger).json() == []


@pytest.mark.parametrize(
    ("changes", "code"),
    [
        ({"symbol": "SPX"}, "INSTRUMENT_NOT_TRADABLE"),
        ({"symbol": "NOPE"}, "INSTRUMENT_NOT_FOUND"),
        ({"firstDay": "2001-01-02"}, "PERIOD_OUTSIDE_HISTORY"),
        ({"lastDay": KO_DAYS[35].isoformat()}, "PERIOD_TOO_SHORT"),
        ({"strategies": [{"templateId": "martingale"}]}, "UNKNOWN_STRATEGY"),
        (
            {"strategies": [{"templateId": "momentum", "parameters": {"period": 1}}]},
            "INVALID_STRATEGY",
        ),
    ],
)
def test_impossible_backtests_are_refused_before_queueing(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    changes: dict[str, Any],
    code: str,
) -> None:
    response = api.post("/api/v1/market/backtests", json=backtest_body(**changes), headers=trader())

    assert response.status_code in (404, 422)
    assert response.json()["code"] == code


@pytest.mark.parametrize(
    "changes",
    [
        {"initialCapital": "99"},
        {"strategies": [{"templateId": "buy-and-hold"}] * 7},
        {"strategies": []},
    ],
)
def test_malformed_requests_are_bad_requests(
    api: TestClient, chosen_history: None, trader: Callable[..., dict[str, str]], changes: Any
) -> None:
    response = api.post("/api/v1/market/backtests", json=backtest_body(**changes), headers=trader())

    assert response.status_code == 400


def test_running_a_backtest_needs_the_strategy_permission(
    api: TestClient, chosen_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    viewer = trader(permissions=("market:read",))

    assert (
        api.post("/api/v1/market/backtests", json=backtest_body(), headers=viewer).status_code
        == 403
    )
    assert api.get("/api/v1/market/strategy-templates", headers=viewer).status_code == 403


def test_a_waiting_backtest_is_cancelled_at_once(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    job = api.post("/api/v1/market/backtests", json=backtest_body(), headers=trader(owner)).json()

    cancelled = api.post(f"/api/v1/market/jobs/{job['jobId']}/cancel", headers=trader(owner))

    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "CANCELLED"
    assert worker.run_once() is None


def test_too_few_sessions_fail_with_an_explanation(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    body = backtest_body(
        symbol="JPM",
        firstDay=JPM_DAYS[0].isoformat(),
        lastDay=(JPM_DAYS[0] + timedelta(days=60)).isoformat(),
    )
    job = api.post("/api/v1/market/backtests", json=body, headers=trader(owner)).json()

    worker.run_once()

    failed = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=trader(owner)).json()
    assert failed["status"] == "FAILED"
    assert failed["error"] == (
        "Seulement 9 séance(s) d'historique sur cette période ; il en faut au moins 20."
    )
    assert failed["resultId"] is None
