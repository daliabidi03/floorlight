import io
import json

from fastapi.testclient import TestClient

from floorlight_observability import CORRELATION_ID_HEADER


def access_lines(stream: io.StringIO) -> list[dict[str, object]]:
    lines = [json.loads(line) for line in stream.getvalue().splitlines()]
    return [line for line in lines if line["logger"] == "floorlight.access"]


def test_each_request_produces_one_access_line(
    client: TestClient, captured_logs: io.StringIO
) -> None:
    client.get("/api/v1/items/3", headers={CORRELATION_ID_HEADER: "acc-1"})

    [line] = access_lines(captured_logs)
    assert line["method"] == "GET"
    assert line["path"] == "/api/v1/items/3"
    assert line["status"] == 200
    assert line["correlationId"] == "acc-1"
    assert isinstance(line["durationMs"], float)


def test_health_checks_are_not_written_in_the_access_log(
    client: TestClient, captured_logs: io.StringIO
) -> None:
    client.get("/api/v1/test/health")

    assert access_lines(captured_logs) == []


def test_metrics_are_labelled_by_route_template_not_by_real_url(client: TestClient) -> None:
    client.get("/api/v1/items/1")
    client.get("/api/v1/items/2")

    metrics = client.get("/metrics").text

    expected = (
        'http_server_requests_seconds_count{method="GET",status="200",'
        'uri="/api/v1/items/{item_id}"} 2.0'
    )
    assert expected in metrics


def test_routes_of_an_included_router_are_labelled_with_their_full_template(
    client: TestClient,
) -> None:
    client.get("/api/v1/catalog/products/5")

    metrics = client.get("/metrics").text

    assert 'uri="/api/v1/catalog/products/{product_id}"' in metrics


def test_unknown_paths_share_a_single_label(client: TestClient) -> None:
    client.get("/nimporte/quoi/1")
    client.get("/nimporte/quoi/2")

    metrics = client.get("/metrics").text

    assert 'http_server_requests_seconds_count{method="GET",status="404",uri="UNKNOWN"} 2.0' in (
        metrics
    )


def test_metrics_endpoint_uses_the_prometheus_format(client: TestClient) -> None:
    response = client.get("/metrics")

    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/plain")


def test_metrics_endpoint_is_not_part_of_the_public_api(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]

    assert "/metrics" not in paths
