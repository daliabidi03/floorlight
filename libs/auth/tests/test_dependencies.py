import logging
from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient

from floorlight_auth.testing import SAMPLE_USER_ID, TokenFactory

from .conftest import (
    ME_PATH,
    REQUIRED_PERMISSION,
    STRESS_TESTS_PATH,
    THRESHOLD_READERS,
    THRESHOLDS_PATH,
)

UNAUTHENTICATED_PROBLEM = {
    "type": "about:blank",
    "title": "Non authentifié",
    "status": 401,
    "detail": "Jeton d'accès absent, expiré ou invalide. Reconnectez-vous.",
    "code": "UNAUTHENTICATED",
}


def test_a_valid_token_gives_access_to_the_user(
    client: TestClient, token_factory: TokenFactory
) -> None:
    response = client.get(ME_PATH, headers=token_factory.authorization_header())

    assert response.status_code == 200
    assert response.json() == {
        "userId": str(SAMPLE_USER_ID),
        "roles": ["ANALYST"],
        "permissions": ["actuarial:use", "market:read", "stress_test:run"],
        "accountType": "COLLABORATOR",
    }


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Basic dXNlcjpwYXNzd29yZA=="},
        {"Authorization": "Bearer"},
        {"Authorization": "Bearer pas-un-jwt"},
    ],
    ids=["en-tête absent", "schéma Basic", "Bearer sans jeton", "jeton illisible"],
)
def test_without_a_usable_token_the_answer_is_a_401_problem(
    client: TestClient, headers: dict[str, str]
) -> None:
    response = client.get(ME_PATH, headers=headers)

    assert response.status_code == 401
    assert response.headers["content-type"] == "application/problem+json"
    assert response.headers["www-authenticate"] == "Bearer"
    assert response.json() == UNAUTHENTICATED_PROBLEM


def test_the_401_does_not_reveal_why_the_token_was_refused(
    client: TestClient, token_factory: TokenFactory
) -> None:
    response = client.get(ME_PATH, headers=token_factory.authorization_header(aud="autre"))

    assert response.json() == UNAUTHENTICATED_PROBLEM


def test_a_user_with_the_required_permission_is_let_through(
    client: TestClient, token_factory: TokenFactory
) -> None:
    headers = token_factory.authorization_header(permissions=[REQUIRED_PERMISSION])

    response = client.post(STRESS_TESTS_PATH, headers=headers)

    assert response.status_code == 200


def test_a_user_without_the_required_permission_gets_a_403_problem(
    client: TestClient, token_factory: TokenFactory
) -> None:
    headers = token_factory.authorization_header(roles=["TRADER"], permissions=["market:read"])

    response = client.post(STRESS_TESTS_PATH, headers=headers)

    assert response.status_code == 403
    assert response.headers["content-type"] == "application/problem+json"
    assert response.json() == {
        "type": "about:blank",
        "title": "Accès refusé",
        "status": 403,
        "detail": "Permission requise : stress_test:run.",
        "code": "FORBIDDEN",
    }


@pytest.mark.parametrize("permission", THRESHOLD_READERS)
def test_one_of_several_permissions_is_enough(
    client: TestClient, token_factory: TokenFactory, permission: str
) -> None:
    headers = token_factory.authorization_header(permissions=[permission])

    assert client.get(THRESHOLDS_PATH, headers=headers).status_code == 200


def test_none_of_the_permissions_gets_a_403_that_names_them(
    client: TestClient, token_factory: TokenFactory
) -> None:
    headers = token_factory.authorization_header(roles=["TRADER"], permissions=["market:read"])

    response = client.get(THRESHOLDS_PATH, headers=headers)

    assert response.status_code == 403
    assert response.json()["detail"] == (
        "Permission requise : stress_test:run ou stress_scenario:manage."
    )


def test_authentication_comes_before_the_permission_check(client: TestClient) -> None:
    assert client.post(STRESS_TESTS_PATH).status_code == 401


def test_the_token_is_never_written_in_the_logs(
    client: TestClient, token_factory: TokenFactory, caplog: pytest.LogCaptureFixture
) -> None:
    accepted = token_factory.issue(permissions=["market:read"])
    expired = token_factory.issue(issued_at=datetime.now(UTC) - timedelta(minutes=20))
    caplog.set_level(logging.DEBUG)

    client.get(ME_PATH, headers={"Authorization": f"Bearer {accepted}"})
    client.post(STRESS_TESTS_PATH, headers={"Authorization": f"Bearer {accepted}"})
    client.get(ME_PATH, headers={"Authorization": f"Bearer {expired}"})

    assert caplog.records, "les refus doivent être journalisés"
    # Message, arguments et champs `extra` de chaque ligne : le jeton n'apparaît nulle part.
    everything_logged = " ".join(str(vars(record)) for record in caplog.records)
    for token in (accepted, expired):
        signature = token.split(".")[2]
        assert signature not in everything_logged


def test_the_contract_declares_the_bearer_scheme_and_the_error_responses(
    client: TestClient,
) -> None:
    document = client.get("/openapi.json").json()
    operation = document["paths"][STRESS_TESTS_PATH]["post"]

    assert document["components"]["securitySchemes"]["bearerAuth"]["scheme"] == "bearer"
    assert operation["security"] == [{"bearerAuth": []}]
    for status_code in ("401", "403", "503"):
        problem = operation["responses"][status_code]["content"]["application/problem+json"]
        assert problem["example"]["status"] == int(status_code)
