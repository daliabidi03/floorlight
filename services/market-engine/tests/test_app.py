from collections.abc import Callable

from fastapi.testclient import TestClient

from app.core.config import API_PREFIX


def test_every_public_route_is_under_the_service_prefix(
    make_client: Callable[[bool], TestClient],
) -> None:
    paths = make_client(True).get("/openapi.json").json()["paths"]

    assert paths
    assert all(path.startswith(f"{API_PREFIX}/") for path in paths)


def test_health_operation_has_a_stable_identifier_for_the_generated_client(
    make_client: Callable[[bool], TestClient],
) -> None:
    operation = make_client(True).get("/openapi.json").json()["paths"][f"{API_PREFIX}/health"]

    assert operation["get"]["operationId"] == "getMarketEngineHealth"


def test_responses_carry_the_correlation_id_of_the_request(
    make_client: Callable[[bool], TestClient],
) -> None:
    response = make_client(True).get(
        f"{API_PREFIX}/health", headers={"X-Correlation-Id": "trace-1"}
    )

    assert response.headers["X-Correlation-Id"] == "trace-1"


def test_metrics_are_exposed_for_prometheus(make_client: Callable[[bool], TestClient]) -> None:
    client = make_client(True)
    client.get(f"{API_PREFIX}/health")

    metrics = client.get("/metrics").text

    assert f'uri="{API_PREFIX}/health"' in metrics


def test_unknown_routes_answer_404(make_client: Callable[[bool], TestClient]) -> None:
    assert make_client(True).get(f"{API_PREFIX}/does-not-exist").status_code == 404
