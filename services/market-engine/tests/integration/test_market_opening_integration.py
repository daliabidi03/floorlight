"""La barre du haut en une lecture (NFR-01, ADR-094) : `GET /opening` rend exactement ce que
rendent `GET /status` et `GET /markets`, avec la même permission."""

from collections.abc import Callable

from fastapi.testclient import TestClient

AuthorizationHeader = Callable[..., dict[str, str]]


def test_the_opening_gives_what_status_and_markets_give(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    opening = api.get("/api/v1/market/opening", headers=authorization())

    assert opening.status_code == 200
    assert (
        opening.json()["status"] == api.get("/api/v1/market/status", headers=authorization()).json()
    )
    assert (
        opening.json()["markets"]
        == api.get("/api/v1/market/markets", headers=authorization()).json()
    )


def test_the_opening_needs_the_market_permission(
    api: TestClient, authorization: AuthorizationHeader
) -> None:
    assert api.get("/api/v1/market/opening").status_code == 401
    assert api.get("/api/v1/market/opening", headers=authorization("ai:use")).status_code == 403
