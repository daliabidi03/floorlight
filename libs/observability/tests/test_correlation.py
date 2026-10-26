import uuid

import pytest
from fastapi.testclient import TestClient

from floorlight_observability import CORRELATION_ID_HEADER, current_correlation_id
from floorlight_observability.correlation import resolve_correlation_id


def is_uuid(value: str) -> bool:
    try:
        uuid.UUID(value)
    except ValueError:
        return False
    return True


def test_keeps_a_safe_received_identifier() -> None:
    assert resolve_correlation_id("req-42-abc") == "req-42-abc"


@pytest.mark.parametrize(
    "unsafe",
    [
        "",
        "avec espace",
        "ligne\nfalsifiée",
        "x" * 65,
        '{"level":"ERROR"}',
    ],
)
def test_replaces_an_unsafe_identifier_by_a_new_uuid(unsafe: str) -> None:
    resolved = resolve_correlation_id(unsafe)
    assert resolved != unsafe
    assert is_uuid(resolved)


def test_creates_an_identifier_when_none_is_received() -> None:
    assert is_uuid(resolve_correlation_id(None))


def test_response_carries_a_new_identifier_when_request_has_none(client: TestClient) -> None:
    response = client.get("/api/v1/items/1")

    assert response.status_code == 200
    assert is_uuid(response.headers[CORRELATION_ID_HEADER])


def test_received_identifier_is_propagated_to_the_handler_and_the_response(
    client: TestClient,
) -> None:
    response = client.get("/api/v1/items/1", headers={CORRELATION_ID_HEADER: "gateway-123"})

    assert response.headers[CORRELATION_ID_HEADER] == "gateway-123"
    assert response.json()["correlationId"] == "gateway-123"


def test_identifier_is_forgotten_after_the_request(client: TestClient) -> None:
    client.get("/api/v1/items/1", headers={CORRELATION_ID_HEADER: "gateway-123"})

    assert current_correlation_id() is None
