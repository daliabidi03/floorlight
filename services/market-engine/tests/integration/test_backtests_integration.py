"""Backtests sur une vraie base et un vrai Redis (ANA-03 à ANA-05, UI-09 ; ADR-002 D8, ADR-021).

Historique choisi : 120 séances de Coca-Cola (KO) jusqu'au lundi 26/10/2026, ouverture égale à la
clôture de la veille ; JPM n'a qu'une séance par semaine (dix lundis) : trop peu de séances.
"""

from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from io import BytesIO
from typing import Any
from uuid import UUID, uuid4

import pytest
from fastapi.testclient import TestClient
from pypdf import PdfReader
from redis import Redis
from sqlalchemy import Engine, text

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
from app.services.strategy_study_repository import StrategyStudyRepository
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
        StrategyStudyRepository(database_engine),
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
        # Le nombre de séances signale un historique trop court avant le lancement (EXT-33)
        "sessions": len(KO_DAYS),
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


def test_my_jobs_are_listed_newest_first_with_their_status_and_only_to_me(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
) -> None:
    owner = uuid4()
    first = api.post("/api/v1/market/backtests", json=backtest_body(), headers=trader(owner)).json()
    api.post(f"/api/v1/market/jobs/{first['jobId']}/cancel", headers=trader(owner))
    second = api.post(
        "/api/v1/market/backtests", json=backtest_body(), headers=trader(owner)
    ).json()

    listed = api.get("/api/v1/market/jobs", headers=trader(owner)).json()

    assert {job["jobId"]: job["status"] for job in listed} == {
        second["jobId"]: "QUEUED",
        first["jobId"]: "CANCELLED",
    }
    assert api.get("/api/v1/market/jobs", headers=trader(uuid4())).json() == []
    # Aucun calcul laissé en file : le worker des tests suivants ne doit pas le prendre
    api.post(f"/api/v1/market/jobs/{second['jobId']}/cancel", headers=trader(owner))


def test_each_strategy_of_a_reopened_backtest_comes_with_its_explained_report(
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

    strategies = api.get(f"/api/v1/market/backtests/{result_id}", headers=trader(owner)).json()[
        "strategies"
    ]

    titles = [section["title"] for section in strategies[1]["explanation"]]
    assert titles == [
        "Face à l'achat-conservation",
        "Meilleure et pire opération",
        "Périodes décisives",
        "Effet des frais",
        "Origine de la plus forte baisse",
        "En bref",
    ]
    reference = strategies[0]["explanation"][0]["sentences"][0]
    assert reference.startswith("C'est la référence de la comparaison")


def test_win_rate_months_and_drawdown_come_with_each_strategy_and_older_ones_say_none(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
    database_engine: Engine,
) -> None:
    """EXT-237 : les mesures déduites du journal et de la courbe ; un backtest enregistré avant
    elles (sans la clé « performance ») se relit, ses mesures valent null."""
    owner = uuid4()
    job = api.post("/api/v1/market/backtests", json=backtest_body(), headers=trader(owner)).json()
    worker.run_once()
    result_id = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=trader(owner)).json()[
        "resultId"
    ]

    strategies = api.get(f"/api/v1/market/backtests/{result_id}", headers=trader(owner)).json()[
        "strategies"
    ]

    hold, crossover = strategies[0], strategies[1]
    performance = hold["performance"]
    assert len(performance["drawdown"]) == len(hold["equity"])
    assert max(performance["drawdown"]) == pytest.approx(hold["metrics"]["maxDrawdown"], abs=1e-6)
    # Achat-conservation : une position, jamais refermée
    assert performance["positions"]["closedPositions"] == 0
    assert performance["positions"]["hasOpenPosition"] is True
    assert performance["positions"]["winRate"] is None
    months = [month["month"] for month in performance["monthlyReturns"]]
    assert months == sorted(set(months))
    assert months[0] == hold["equity"][0]["day"][:7]
    positions = crossover["performance"]["positions"]
    assert positions["closedPositions"] >= (
        positions["winningPositions"] + positions["losingPositions"]
    )

    with database_engine.begin() as connection:
        connection.execute(
            text(
                "UPDATE backtests SET strategies = ("
                "SELECT jsonb_agg(strategy - 'performance') FROM jsonb_array_elements(strategies)"
                " AS strategy) WHERE id = :id"
            ),
            {"id": result_id},
        )
    older = api.get(f"/api/v1/market/backtests/{result_id}", headers=trader(owner)).json()
    assert [strategy["performance"] for strategy in older["strategies"]] == [None] * 4
    assert older["strategies"][0]["metrics"] == hold["metrics"]


def test_two_identical_strategies_are_refused_before_queueing(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    crossover = {"templateId": "moving-average-crossover"}
    same_rules = {"templateId": "moving-average-crossover", "parameters": {"fast": 20, "slow": 50}}
    other_rules = {"templateId": "moving-average-crossover", "parameters": {"fast": 10}}

    refused = api.post(
        "/api/v1/market/backtests",
        json=backtest_body(strategies=[crossover, other_rules, same_rules]),
        headers=trader(owner),
    )

    assert refused.status_code == 422
    assert refused.json()["code"] == "DUPLICATE_STRATEGY"
    assert "1 et 3" in refused.json()["detail"]
    assert worker.run_once() is None
    accepted = api.post(
        "/api/v1/market/backtests",
        json=backtest_body(strategies=[crossover, other_rules]),
        headers=trader(owner),
    )
    assert accepted.status_code == 202
    api.post(f"/api/v1/market/jobs/{accepted.json()['jobId']}/cancel", headers=trader(owner))


def test_every_strategy_of_the_library_is_explained_in_plain_words(
    api: TestClient, trader: Callable[..., dict[str, str]]
) -> None:
    templates = api.get("/api/v1/market/strategy-templates", headers=trader()).json()

    assert all(item["worksWhen"] and item["failsWhen"] for item in templates)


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


def sma(period: int) -> dict[str, Any]:
    return {"kind": "SMA", "period": period}


PRICE = {"kind": "PRICE"}
TREND_RULES: dict[str, Any] = {
    "entry": [{"left": PRICE, "comparison": "CROSSES_ABOVE", "right": sma(10)}],
    "entryMatch": "ALL",
    "exit": [{"left": PRICE, "comparison": "CROSSES_BELOW", "right": sma(10)}],
    "exitMatch": "ANY",
    "stopLoss": "0.1",
    "takeProfit": None,
}


def test_the_builder_checks_rules_and_reads_them_in_french(
    api: TestClient, chosen_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    valid = api.post("/api/v1/market/strategy-rules/check", json=TREND_RULES, headers=trader())
    too_short = api.post(
        "/api/v1/market/strategy-rules/check",
        json=TREND_RULES | {"entry": [{"left": PRICE, "comparison": "ABOVE", "right": sma(1)}]},
        headers=trader(),
    )
    no_entry = api.post(
        "/api/v1/market/strategy-rules/check", json=TREND_RULES | {"entry": []}, headers=trader()
    )

    assert valid.json() == {
        "isValid": True,
        "problem": None,
        "rulesText": [
            "Acheter quand le cours de clôture passe au-dessus de la moyenne mobile simple sur "
            "10 séances.",
            "Vendre quand le cours de clôture passe au-dessous de la moyenne mobile simple sur "
            "10 séances.",
            "Stop-loss : vendre si le cours clôture 10 % sous le prix moyen d'entrée.",
        ],
    }
    assert too_short.json()["problem"] == (
        "Moyenne mobile simple : période entre 2 et 250 séances."
    )
    assert no_entry.json() == {
        "isValid": False,
        "problem": "Ajoutez au moins une condition d'entrée.",
        "rulesText": [
            "Acheter le lendemain de la première séance, une seule fois.",
            "Vendre quand le cours de clôture passe au-dessous de la moyenne mobile simple sur "
            "10 séances.",
            "Stop-loss : vendre si le cours clôture 10 % sous le prix moyen d'entrée.",
        ],
    }


def test_the_library_gives_its_rules_as_a_starting_point(
    api: TestClient, chosen_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    templates = api.get("/api/v1/market/strategy-templates", headers=trader()).json()

    rsi = next(template for template in templates if template["id"] == "rsi-reversal")
    assert rsi["rules"]["entry"] == [
        {
            "left": {"kind": "RSI", "period": 14, "width": None, "value": None},
            "comparison": "BELOW",
            "right": {"kind": "CONSTANT", "period": None, "width": None, "value": 30.0},
        }
    ]
    assert rsi["rulesText"][0] == "Acheter quand le RSI sur 14 séances est au-dessous de 30."


def test_a_built_strategy_is_backtested_beside_the_reference(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    body = backtest_body(
        strategies=[
            {"templateId": "buy-and-hold"},
            {"name": "Tendance sur 10 séances", "rules": TREND_RULES},
        ]
    )
    job = api.post("/api/v1/market/backtests", json=body, headers=trader(owner)).json()
    worker.run_once()
    result_id = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=trader(owner)).json()[
        "resultId"
    ]

    backtest = api.get(f"/api/v1/market/backtests/{result_id}", headers=trader(owner)).json()

    built = backtest["strategies"][1]
    assert (built["name"], built["templateId"]) == ("Tendance sur 10 séances", None)
    assert built["rules"]["stopLoss"] == "0.1"
    assert built["rulesText"][0].startswith("Acheter quand le cours de clôture passe au-dessus")
    # Calculé à la main sur les vagues : au début de la période (séance 30), le cours monte déjà
    # au-dessus de sa moyenne, sans la croiser. Il la croise à la reprise de la 3e vague :
    # séance 83, clôture 103 contre une moyenne sur 10 séances de 102,1, alors que la veille 102
    # était sous 102,4. Achat à l'ouverture de la séance 84 ; la hausse dure jusqu'au bout.
    assert [(trade["day"], trade["reason"]) for trade in built["trades"]] == [
        (KO_DAYS[84].isoformat(), "ENTRY")
    ]


def test_common_protections_apply_to_each_strategy_but_the_reference(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    body = backtest_body(
        strategies=[
            {"templateId": "buy-and-hold"},
            {"name": "Tendance sur 10 séances", "rules": TREND_RULES},
            {"templateId": "momentum"},
        ]
    ) | {"stopLoss": "0.05", "takeProfit": "0.20"}

    backtest = finished_backtest(api, worker, trader(uuid4()), body)

    reference, built, momentum = backtest["strategies"]
    # La référence reste un achat-conservation pur ; la stratégie construite garde son propre
    # stop-loss (10 %) et reçoit le take-profit commun ; le momentum reçoit les deux
    assert (reference["rules"]["stopLoss"], reference["rules"]["takeProfit"]) == (None, None)
    assert (built["rules"]["stopLoss"], built["rules"]["takeProfit"]) == ("0.1", "0.20")
    assert (momentum["rules"]["stopLoss"], momentum["rules"]["takeProfit"]) == ("0.05", "0.20")
    assert any(sentence.startswith("Stop-loss") for sentence in momentum["rulesText"])


def test_a_common_protection_out_of_bounds_is_refused(
    api: TestClient, chosen_history: None, trader: Callable[..., dict[str, str]]
) -> None:
    body = backtest_body(strategies=[{"templateId": "momentum"}]) | {"stopLoss": "0.95"}

    response = api.post("/api/v1/market/backtests", json=body, headers=trader())

    assert response.status_code == 400


@pytest.mark.parametrize(
    ("strategy", "status", "detail"),
    [
        (
            {"name": "Sans entrée", "rules": TREND_RULES | {"entry": []}},
            422,
            "Sans entrée : Ajoutez au moins une condition d'entrée.",
        ),
        (
            {"name": "Stop trop serré", "rules": TREND_RULES | {"stopLoss": "0.001"}},
            422,
            "Stop trop serré : Stop-loss : entre 0,5 % et 90 % du prix d'entrée.",
        ),
        ({"templateId": "momentum", "name": "Les deux", "rules": TREND_RULES}, 400, None),
        ({"rules": TREND_RULES}, 400, None),
    ],
)
def test_impossible_built_strategies_are_refused(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    strategy: dict[str, Any],
    status: int,
    detail: str | None,
) -> None:
    response = api.post(
        "/api/v1/market/backtests", json=backtest_body(strategies=[strategy]), headers=trader()
    )

    assert response.status_code == status
    if detail is not None:
        assert response.json()["detail"] == detail


def finished_backtest(
    api: TestClient, worker: JobWorker, header: dict[str, str], body: dict[str, Any]
) -> dict[str, Any]:
    job = api.post("/api/v1/market/backtests", json=body, headers=header).json()
    worker.run_once()
    result_id = api.get(f"/api/v1/market/jobs/{job['jobId']}", headers=header).json()["resultId"]
    backtest: dict[str, Any] = api.get(
        f"/api/v1/market/backtests/{result_id}", headers=header
    ).json()
    return backtest


def report_words(content: bytes) -> str:
    """Le texte du rapport tel qu'un lecteur le copie : espaces, insécables et sauts de ligne
    ramenés à une espace."""
    reader = PdfReader(BytesIO(content))
    return " ".join(" ".join(page.extract_text() for page in reader.pages).split())


def french_amount(value: str) -> str:
    return f"{Decimal(value):,.2f}".replace(",", " ").replace(".", ",")


def test_the_owner_downloads_a_pdf_report_that_says_what_the_screen_says(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    backtest = finished_backtest(api, worker, trader(owner), backtest_body())

    response = api.get(
        f"/api/v1/market/backtests/{backtest['id']}/report.pdf", headers=trader(owner)
    )

    assert response.status_code == 200
    assert response.headers["content-type"] == "application/pdf"
    assert response.headers["content-disposition"].startswith('attachment; filename="backtest-KO-')
    assert response.headers["cache-control"] == "private, no-store"
    metadata = PdfReader(BytesIO(response.content)).metadata
    assert metadata is not None
    assert (metadata.title, metadata.author) == (backtest["name"], "Floorlight")
    words = report_words(response.content)
    assert "Simulation éducative sur l'historique" in words
    assert "Aucun conseil en investissement." in words
    assert "généré le 27/10/2026 à 14:00 UTC" in words
    assert (
        f"période du {KO_DAYS[30]:%d/%m/%Y} au {KO_DAYS[-1]:%d/%m/%Y} · capital de départ "
        "10 000,00 USD · historique synthétique (étiqueté)"
    ) in words
    assert "Historique synthétique Floorlight" in words
    assert "Sans biais d'anticipation" in words
    hold = backtest["strategies"][0]
    # La valeur finale de l'achat-conservation, vérifiée à la main dans le test du calcul
    assert french_amount(hold["metrics"]["finalValue"]) + " USD" in words
    for strategy in backtest["strategies"]:
        assert strategy["name"] in words
        for sentence in strategy["rulesText"]:
            assert " ".join(sentence.split()) in words
    for measure in ("Valeur finale", "Ratio de Sharpe", "Drawdown maximal", "Fourchette et impact"):
        assert measure in words


def test_nobody_else_downloads_the_report(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    backtest = finished_backtest(api, worker, trader(owner), backtest_body())
    report = f"/api/v1/market/backtests/{backtest['id']}/report.pdf"

    assert api.get(report, headers=trader(uuid4())).status_code == 404
    assert api.get(report, headers=trader(owner, permissions=())).status_code == 403
    assert (
        api.get(f"/api/v1/market/backtests/{uuid4()}/report.pdf", headers=trader(owner)).status_code
        == 404
    )


def test_a_typed_name_is_written_as_text_never_read_as_markup(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    owner = uuid4()
    name = "Cours > moyenne <b>& stop</b>"
    body = backtest_body(
        strategies=[{"templateId": "buy-and-hold"}, {"name": name, "rules": TREND_RULES}]
    )
    backtest = finished_backtest(api, worker, trader(owner), body)

    response = api.get(
        f"/api/v1/market/backtests/{backtest['id']}/report.pdf", headers=trader(owner)
    )

    assert response.status_code == 200
    words = report_words(response.content)
    assert f"{name} (construite sans code)" in words


def test_the_administration_finds_the_results_of_everyone(
    api: TestClient,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
    authorization: Callable[..., dict[str, str]],
    chosen_history: None,
) -> None:
    body = backtest_body(name="Résultat à retrouver")
    assert api.post("/api/v1/market/backtests", json=body, headers=trader()).status_code == 202
    assert worker.run_once() is not None
    route = "/api/v1/market/admin/results"

    found = api.get(route, headers=authorization("results:read")).json()
    searched = api.get(
        route, params={"query": "retrouver"}, headers=authorization("results:read")
    ).json()
    missed = api.get(
        route, params={"query": "absent"}, headers=authorization("results:read")
    ).json()
    refused = api.get(route, headers=authorization("market:read"))

    names = [item["name"] for item in found]
    assert "Résultat à retrouver" in names
    assert found[names.index("Résultat à retrouver")]["kindLabel"] == "Backtest"
    assert [item["name"] for item in searched] == ["Résultat à retrouver"]
    assert missed == []
    assert refused.status_code == 403


def test_my_analyses_give_what_the_four_separate_lists_give(
    api: TestClient,
    chosen_history: None,
    trader: Callable[..., dict[str, str]],
    worker: JobWorker,
) -> None:
    """« Mes analyses » en une lecture (NFR-01, ADR-094) : ce que donnent les quatre listes."""
    owner = uuid4()
    api.post("/api/v1/market/backtests", json=backtest_body(), headers=trader(owner))
    worker.run_once()
    cancelled = api.post(
        "/api/v1/market/backtests", json=backtest_body(), headers=trader(owner)
    ).json()
    api.post(f"/api/v1/market/jobs/{cancelled['jobId']}/cancel", headers=trader(owner))

    grouped = api.get("/api/v1/market/my-analyses", headers=trader(owner)).json()

    assert len(grouped["backtests"]) == 1
    assert len(grouped["jobs"]) == 2
    for part, route in (
        ("backtests", "/api/v1/market/backtests"),
        ("strategyStudies", "/api/v1/market/strategy-studies"),
        ("pairsBacktests", "/api/v1/market/pairs-backtests"),
        ("jobs", "/api/v1/market/jobs"),
    ):
        assert grouped[part] == api.get(route, headers=trader(owner)).json(), part
    assert api.get("/api/v1/market/my-analyses", headers=trader(uuid4())).json() == {
        "backtests": [],
        "strategyStudies": [],
        "pairsBacktests": [],
        "jobs": [],
    }


def test_without_the_strategy_permission_my_analyses_hold_only_my_jobs(
    api: TestClient, trader: Callable[..., dict[str, str]]
) -> None:
    analyst = trader(uuid4(), ("ai:use",))

    grouped = api.get("/api/v1/market/my-analyses", headers=analyst)

    assert grouped.status_code == 200
    assert grouped.json() == {
        "backtests": None,
        "strategyStudies": None,
        "pairsBacktests": None,
        "jobs": [],
    }
    assert api.get("/api/v1/market/my-analyses").status_code == 401
