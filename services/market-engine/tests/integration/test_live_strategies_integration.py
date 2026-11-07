"""Les stratégies en direct vues de market-engine (EXT-16) : la décision et le rejeu.

Historique choisi : 60 séances de Coca-Cola en hausse régulière, de 100 à 159, plus une séance du
jour (mardi 27/10/2026) à 500, qui n'est pas close et ne doit jamais être lue.
"""

from collections.abc import Iterator
from datetime import date
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from app.core.config import Settings
from app.domain.backtest.library import find_template
from app.domain.synthetic_history import business_days_before
from app.main import create_app
from app.services.backtest_codec import rules_to_json
from app.services.candle_repository import CandleRepository
from app.services.history_service import ensure_history
from tests.integration.conftest import FIXED_NOW
from tests.integration.test_backtests_integration import candles

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
HEADERS = {"Authorization": f"Bearer {SERVICE_TOKEN}"}
TODAY = date(2026, 10, 27)
SESSIONS = 60
DAYS = business_days_before(TODAY, SESSIONS)
CLOSES = [Decimal(100 + index) for index in range(SESSIONS)]
ROOT = "/internal/v1/live-strategies"


def momentum_rules() -> dict[str, Any]:
    template = find_template("momentum")
    assert template is not None
    return rules_to_json(template.build({"period": 10}))


@pytest.fixture(scope="module")
def rising_history(database_engine: Engine) -> Iterator[None]:
    repository = CandleRepository(database_engine)
    days = [*DAYS, TODAY]
    closes = [*CLOSES, Decimal(500)]
    repository.replace_history("KO", candles(days, closes), "SYNTHETIC")
    yield
    repository.replace_history("KO", [], "SYNTHETIC")
    ensure_history(database_engine, TODAY)


@pytest.fixture
def internal_api(service_settings: Settings) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    app = create_app(settings)
    app.state.clock = lambda: FIXED_NOW
    with TestClient(app) as client:
        yield client


def decide(api: TestClient, **changes: Any) -> dict[str, Any]:
    body = {
        "symbol": "KO",
        "rules": momentum_rules(),
        "quantity": "0",
        "entryPrice": None,
        "hasEntered": False,
        "cash": "1000",
    } | changes
    answer = api.post(f"{ROOT}/decisions", json=body, headers=HEADERS)
    assert answer.status_code == 200, answer.text
    return dict(answer.json())


def test_the_decision_reads_only_closed_sessions(
    internal_api: TestClient, rising_history: None
) -> None:
    answer = decide(internal_api)

    assert answer["closeDay"] == DAYS[-1].isoformat()
    assert Decimal(answer["closePrice"]) == CLOSES[-1]


def test_a_rising_market_buys_what_the_capital_pays_and_says_why(
    internal_api: TestClient, rising_history: None
) -> None:
    answer = decide(internal_api)

    assert answer["action"] == "BUY"
    assert answer["reason"].startswith("Acheté parce que")
    # 1 000 / 159 = 6,28 : 6 titres entiers, fourchette et frais compris
    assert Decimal(answer["quantity"]) == 6


def test_a_held_position_is_kept_while_the_rules_hold(
    internal_api: TestClient, rising_history: None
) -> None:
    answer = decide(internal_api, quantity="6", entryPrice="150", hasEntered=True, cash="100")

    assert answer["action"] == "HOLD"
    assert Decimal(answer["quantity"]) == 0


def test_the_replay_is_the_backtest_of_the_same_period(
    internal_api: TestClient, rising_history: None
) -> None:
    body = {
        "symbol": "KO",
        "rules": momentum_rules(),
        "firstDay": DAYS[40].isoformat(),
        "capital": "1000",
    }

    answer = internal_api.post(f"{ROOT}/replays", json=body, headers=HEADERS).json()

    assert answer["hasSession"] is True
    assert answer["lastDay"] == DAYS[-1].isoformat()
    assert Decimal(answer["lastClose"]) == CLOSES[-1]
    assert answer["totalReturn"] > 0
    assert answer["tradeCount"] >= 1


def test_no_session_closed_yet_means_no_replay(
    internal_api: TestClient, rising_history: None
) -> None:
    body = {
        "symbol": "KO",
        "rules": momentum_rules(),
        "firstDay": TODAY.isoformat(),
        "capital": "1000",
    }

    answer = internal_api.post(f"{ROOT}/replays", json=body, headers=HEADERS).json()

    assert answer["hasSession"] is False


def test_an_unknown_backtest_is_not_found(internal_api: TestClient) -> None:
    answer = internal_api.post(
        f"{ROOT}/backtested",
        json={
            "ownerId": "00000000-0000-0000-0000-000000000001",
            "backtestId": "00000000-0000-0000-0000-000000000002",
            "strategyKey": "s1",
        },
        headers=HEADERS,
    )

    assert answer.status_code == 404
