from datetime import UTC, datetime, timedelta

from fastapi.testclient import TestClient

from app.core.config import API_PREFIX, SERVICE_NAME
from floorlight_auth.testing import SAMPLE_USER_ID, TokenFactory, tamper

ACCESS_PATH = f"{API_PREFIX}/access"


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_a_valid_token_shows_what_the_service_knows_about_the_caller(
    client: TestClient, token_factory: TokenFactory
) -> None:
    token = token_factory.issue(
        roles=["TRADER", "ANALYST"],
        permissions=["stress_test:run", "market:read"],
        accountType="CLIENT",
    )

    response = client.get(ACCESS_PATH, headers=bearer(token))

    assert response.status_code == 200
    assert response.json() == {
        "service": SERVICE_NAME,
        "userId": str(SAMPLE_USER_ID),
        "roles": ["ANALYST", "TRADER"],
        "permissions": ["market:read", "stress_test:run"],
        "accountType": "CLIENT",
    }


def test_without_a_token_the_answer_is_a_401_problem(client: TestClient) -> None:
    response = client.get(ACCESS_PATH)

    assert response.status_code == 401
    assert response.headers["content-type"] == "application/problem+json"
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json()["code"] == "UNAUTHENTICATED"


def test_a_tampered_token_is_refused(client: TestClient, token_factory: TokenFactory) -> None:
    promoted = tamper(token_factory.issue(), roles=["ADMIN"], permissions=["user:manage"])

    assert client.get(ACCESS_PATH, headers=bearer(promoted)).status_code == 401


def test_a_token_signed_by_another_key_is_refused(client: TestClient) -> None:
    impostor = TokenFactory()

    assert client.get(ACCESS_PATH, headers=bearer(impostor.issue())).status_code == 401


def test_an_expired_token_is_refused(client: TestClient, token_factory: TokenFactory) -> None:
    expired = token_factory.issue(issued_at=datetime.now(UTC) - timedelta(minutes=20))

    assert client.get(ACCESS_PATH, headers=bearer(expired)).status_code == 401


def test_access_operation_is_documented_as_protected(client: TestClient) -> None:
    operation = client.get("/openapi.json").json()["paths"][ACCESS_PATH]["get"]

    assert operation["operationId"] == "getMarketEngineAccess"
    assert operation["tags"] == ["Accès"]
    assert operation["security"] == [{"bearerAuth": []}]
    assert "401" in operation["responses"]
