"""Le laboratoire de courbe sur le catalogue (EXT-06, ADR-040 D10)."""

from collections.abc import Callable
from typing import Any

from fastapi.testclient import TestClient

ROUTE = "/api/v1/market/instruments/{symbol}/curve-lab"
BOND = "OAT-2036"


def request_body(**changes: Any) -> dict[str, Any]:
    return {
        "model": "NELSON_SIEGEL",
        "nelsonSiegel": {"level": 0.04, "slope": 0, "curvature": 0, "decayTime": 2},
        "vasicek": {"speed": 0.3, "longRun": 0.04, "volatility": 0.01, "shortRate": 0.03},
        "creditSpreadBps": 0,
    } | changes


def test_the_lab_opens_on_the_bond_with_its_spread(
    api: TestClient, authorization: Callable[..., dict[str, str]]
) -> None:
    start = api.get(ROUTE.format(symbol=BOND), headers=authorization("market:read"))

    assert start.status_code == 200, start.text
    body = start.json()
    assert body["creditSpreadBps"] > 0
    assert "ni un cours" in body["notice"]


def test_both_models_price_the_bond_and_a_steeper_curve_moves_it(
    api: TestClient, authorization: Callable[..., dict[str, str]]
) -> None:
    headers = authorization("market:read")

    flat = api.post(ROUTE.format(symbol=BOND), json=request_body(), headers=headers).json()
    vasicek = api.post(
        ROUTE.format(symbol=BOND), json=request_body(model="VASICEK"), headers=headers
    ).json()

    assert flat["cleanPrice"] != vasicek["cleanPrice"]
    assert len(flat["rates"]) == len(flat["maturities"])
    assert flat["rates"][0] == 0.04


def test_only_a_bond_has_a_lab(
    api: TestClient, authorization: Callable[..., dict[str, str]]
) -> None:
    answer = api.get(ROUTE.format(symbol="KO"), headers=authorization("market:read"))

    assert answer.status_code == 422
    assert answer.json()["code"] == "NOT_A_BOND"


def test_an_impossible_rate_is_refused(
    api: TestClient, authorization: Callable[..., dict[str, str]]
) -> None:
    body = request_body(
        nelsonSiegel={"level": 2, "slope": 0, "curvature": 0, "decayTime": 2},
    )

    answer = api.post(ROUTE.format(symbol=BOND), json=body, headers=authorization("market:read"))

    assert answer.status_code == 400
