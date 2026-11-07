"""Le filtre islamique sur une vraie base (EXT-05, ADR-040 D9) : le catalogue et les seuils réglés
par l'administrateur, avec leur trace au journal d'audit. La capitalisation calculée est testée à
part (`tests/test_islamic_balance.py`).
"""

from collections.abc import Callable
from decimal import Decimal
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from floorlight_auth.testing import TokenFactory

ROUTE = "/api/v1/market/islamic-screening"
THRESHOLDS = f"{ROUTE}/thresholds"


def answer_for(api: TestClient, headers: dict[str, str], *symbols: str) -> Any:
    response = api.post(ROUTE, json={"symbols": list(symbols)}, headers=headers)
    assert response.status_code == 200, response.text
    return response.json()


@pytest.fixture
def reader(token_factory: TokenFactory) -> dict[str, str]:
    token = token_factory.issue(roles=["TRADER"], permissions=["market:read"])
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def administrator(token_factory: TokenFactory) -> Callable[[], dict[str, str]]:
    def header() -> dict[str, str]:
        token = token_factory.issue(roles=["ADMIN"], permissions=["simulation_settings:manage"])
        return {"Authorization": f"Bearer {token}"}

    return header


def test_a_bond_and_a_bank_are_excluded_a_currency_is_not_assessed(
    api: TestClient, reader: dict[str, str]
) -> None:
    body = answer_for(api, reader, "JPM", "USDTND")

    verdicts = {item["symbol"]: item["verdict"] for item in body["instruments"]}
    assert verdicts == {"JPM": "NON_COMPLIANT", "USDTND": "NOT_ASSESSED"}
    assert "AAOIFI" in body["notice"]


def test_a_company_without_a_report_is_not_called_compliant(
    api: TestClient, reader: dict[str, str]
) -> None:
    item = answer_for(api, reader, "AAPL")["instruments"][0]

    assert item["verdict"] == "NOT_ASSESSED"
    assert item["debtShare"] is None


DEFAULT_THRESHOLDS = {
    "maxDebtShare": "0.30",
    "maxCashShare": "0.30",
    "maxNonCompliantRevenueShare": "0.05",
}


def test_the_administrator_tightens_the_thresholds_and_leaves_a_trace(
    api: TestClient,
    administrator: Callable[[], dict[str, str]],
    database_engine: Engine,
) -> None:
    changed = api.put(
        THRESHOLDS,
        json={
            "maxDebtShare": "0.25",
            "maxCashShare": "0.20",
            "maxNonCompliantRevenueShare": "0.04",
        },
        headers=administrator(),
    )
    try:
        assert changed.status_code == 204
        read = api.get(THRESHOLDS, headers=administrator()).json()
        assert Decimal(read["maxDebtShare"]) == Decimal("0.25")
        assert Decimal(read["maxNonCompliantRevenueShare"]) == Decimal("0.04")
        with database_engine.connect() as connection:
            traces = connection.execute(
                text("SELECT count(*) FROM audit_outbox WHERE action = 'ISLAMIC_SCREENING_CHANGED'")
            ).scalar_one()
        assert traces == 1
    finally:
        api.put(
            THRESHOLDS,
            json=DEFAULT_THRESHOLDS,
            headers=administrator(),
        )


def test_a_threshold_out_of_bounds_is_refused(
    api: TestClient, administrator: Callable[[], dict[str, str]]
) -> None:
    answer = api.put(
        THRESHOLDS, json={**DEFAULT_THRESHOLDS, "maxDebtShare": "0.90"}, headers=administrator()
    )

    assert answer.status_code == 400


def test_a_reader_cannot_change_the_thresholds(api: TestClient, reader: dict[str, str]) -> None:
    answer = api.put(THRESHOLDS, json=DEFAULT_THRESHOLDS, headers=reader)

    assert answer.status_code == 403
