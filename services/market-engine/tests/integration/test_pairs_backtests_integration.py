"""Backtests de trading de paires sur une vraie base et un vrai Redis (FOR-04, F-STR-07, F-STR-08).

Historique choisi : 400 séances jusqu'au lundi 26/10/2026, ouverture égale à la clôture de la
veille. L'argent (SI) ondule lentement autour de 30 USD ; l'or (GC) vaut l'argent fois 60, fois
e^d, où l'écart d oscille sur 40 séances : de ±3 % pendant les 120 séances de formation, de ±6 %
ensuite. Le modèle apprend donc un bêta proche de 1 et un écart-type de 2 % environ ; pendant le
trading, l'écart réduit dépasse ±2 et revient vers 0 à chaque oscillation : des allers-retours.
Le cuivre (HG) n'a que 100 séances : trop peu pour 120 séances de formation.
"""

import math
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.domain.candles import Candle
from app.domain.synthetic_history import business_days_before
from app.services.candle_repository import CandleRepository
from app.services.catalogue_repository import CatalogueRepository
from app.services.execution_parameters_service import ExecutionParametersService
from app.services.execution_service import ExecutionService
from app.services.history_service import ensure_history
from app.services.pairs_backtest_repository import PairsBacktestRepository
from app.services.pairs_backtest_service import PAIRS_KIND, PairsBacktestService
from app.services.simulation_repository import SimulationRepository
from floorlight_auth.testing import TokenFactory
from floorlight_jobs import JobRepository, JobWorker, RedisJobEvents
from tests.integration.conftest import FIXED_NOW

TODAY = date(2026, 10, 27)
SESSIONS = 400
FORMATION = 120
DAYS = business_days_before(TODAY, SESSIONS)
SHORT_DAYS = business_days_before(TODAY, 100)
CYCLE = 40
SEEDED = ("GC", "SI", "HG")


def silver_closes() -> list[Decimal]:
    return [
        Decimal(str(round(30 * (1 + 0.1 * math.sin(index / 30)), 4))) for index in range(SESSIONS)
    ]


def gold_closes() -> list[Decimal]:
    closes = []
    for index, silver in enumerate(silver_closes()):
        amplitude = 0.03 if index < FORMATION else 0.06
        deviation = amplitude * math.sin(2 * math.pi * index / CYCLE)
        closes.append(Decimal(str(round(float(silver) * 60 * math.exp(deviation), 4))))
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
            volume=10_000_000,
        )
        for day, open_, close in zip(days, opens, closes, strict=True)
    ]


@pytest.fixture(scope="module")
def chosen_history(database_engine: Engine) -> Iterator[None]:
    repository = CandleRepository(database_engine)
    repository.replace_history("SI", candles(DAYS, silver_closes()), "SYNTHETIC")
    repository.replace_history("GC", candles(DAYS, gold_closes()), "SYNTHETIC")
    repository.replace_history("HG", candles(SHORT_DAYS, [Decimal(4)] * 100), "SYNTHETIC")
    yield
    for symbol in SEEDED:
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


@pytest.fixture
def worker(database_engine: Engine, redis_client: Any) -> JobWorker:
    """Le worker de `market-jobs`, branché sur la même base et le même Redis."""
    jobs = JobRepository(database_engine)
    executions = ExecutionService(
        CatalogueRepository(database_engine),
        SimulationRepository(database_engine),
        ExecutionParametersService(database_engine),
    )
    service = PairsBacktestService(
        jobs,
        PairsBacktestRepository(database_engine),
        CandleRepository(database_engine),
        executions,
        lambda: FIXED_NOW,
    )
    return JobWorker(
        jobs,
        RedisJobEvents(redis_client, "market-engine"),
        {PAIRS_KIND: service.run},
        lambda: FIXED_NOW,
    )


def body(**changes: Any) -> dict[str, Any]:
    return {"symbolA": "GC", "symbolB": "SI", "years": 1, "initialCapital": "100000"} | changes


@pytest.mark.usefixtures("chosen_history")
def test_a_pair_is_queued_computed_and_reopened(
    api: TestClient, trader: Callable[..., dict[str, str]], worker: JobWorker
) -> None:
    owner = uuid4()
    started = api.post("/api/v1/market/pairs-backtests", json=body(), headers=trader(owner))

    assert started.status_code == 202
    job = started.json()
    assert started.headers["Location"] == f"/api/v1/market/jobs/{job['jobId']}"
    assert worker.run_once() is not None
    followed = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=trader(owner)).json()
    assert followed["status"] == "SUCCEEDED", followed

    result = api.get(
        f"/api/v1/market/pairs-backtests/{followed['resultId']}", headers=trader(owner)
    )
    assert result.status_code == 200
    backtest = result.json()
    assert backtest["currency"] == "USD"
    assert (backtest["nameA"], backtest["nameB"]) == ("Or", "Argent")
    assert backtest["isSynthetic"] is True
    # Formation : les 120 séances qui finissent à la première décision
    first = DAYS.index(date.fromisoformat(backtest["firstDay"]))
    assert backtest["formationFirstDay"] == DAYS[first - FORMATION + 1].isoformat()
    assert backtest["lastDay"] == DAYS[-1].isoformat()
    assert backtest["model"]["beta"] == pytest.approx(1.0, abs=0.15)
    assert backtest["rules"] == {"formationDays": 120, "entryZ": 2.0, "exitZ": 0.5, "stopZ": 4.0}

    pairs, reference = backtest["strategies"]
    assert (pairs["key"], reference["key"]) == ("pairs", "reference")
    assert len(backtest["zScores"]) == len(pairs["equity"]) == len(reference["equity"])
    assert max(abs(point["value"]) for point in backtest["zScores"]) > 2
    trades = pairs["trades"]
    assert len(trades) >= 8
    # Chaque décision se lit à la clôture et s'exécute le lendemain : jamais le premier jour
    assert trades[0]["day"] > backtest["firstDay"]
    assert {trade["symbol"] for trade in trades} == {"GC", "SI"}
    assert {trade["reason"] for trade in trades} <= {"ENTRY", "EXIT", "STOP"}
    # L'écart revient à chaque oscillation : les allers-retours rapportent
    assert pairs["metrics"]["totalReturn"] > 0
    assert [trade["reason"] for trade in reference["trades"]] == ["HOLD", "HOLD"]

    summaries = api.get("/api/v1/market/pairs-backtests", headers=trader(owner)).json()
    assert [summary["id"] for summary in summaries] == [backtest["id"]]
    assert summaries[0]["pairsReturn"] == pytest.approx(pairs["metrics"]["totalReturn"])
    assert summaries[0]["referenceReturn"] == pytest.approx(reference["metrics"]["totalReturn"])
    # Personne d'autre ne le voit
    other = api.get(f"/api/v1/market/pairs-backtests/{backtest['id']}", headers=trader(uuid4()))
    assert other.status_code == 404


@pytest.mark.usefixtures("chosen_history")
def test_a_short_common_history_fails_with_an_explanation(
    api: TestClient, trader: Callable[..., dict[str, str]], worker: JobWorker
) -> None:
    owner = uuid4()
    job = api.post(
        "/api/v1/market/pairs-backtests", json=body(symbolB="HG"), headers=trader(owner)
    ).json()
    worker.run_once()

    followed = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=trader(owner)).json()
    assert followed["status"] == "FAILED"
    assert "Historique commun trop court" in followed["error"]


def test_impossible_pairs_are_refused_before_queueing(
    api: TestClient, trader: Callable[..., dict[str, str]]
) -> None:
    refused = {
        "CURRENCY_MISMATCH": body(symbolB="AIR"),
        "SAME_INSTRUMENT": body(symbolB="GC"),
        "INSTRUMENT_NOT_TRADABLE": body(symbolB="SPX"),
        "INVALID_RULES": body(entryZ=3.0, stopZ=2.5),
    }
    for code, request in refused.items():
        response = api.post("/api/v1/market/pairs-backtests", json=request, headers=trader())
        assert response.status_code == 422, code
        assert response.json()["code"] == code
    assert (
        api.post("/api/v1/market/pairs-backtests", json=body(years=6), headers=trader()).status_code
        == 400
    )
    assert (
        api.post(
            "/api/v1/market/pairs-backtests",
            json=body(),
            headers=trader(permissions=("academy:learn",)),
        ).status_code
        == 403
    )
