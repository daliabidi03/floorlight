import io
import json
import logging
import logging.config
import sys
from typing import Any

from fastapi.testclient import TestClient

from floorlight_observability import CORRELATION_ID_HEADER, JsonFormatter, build_logging_config

from .conftest import SERVICE_NAME


def log_lines(stream: io.StringIO) -> list[dict[str, Any]]:
    return [json.loads(line) for line in stream.getvalue().splitlines()]


def format_record(record: logging.LogRecord) -> dict[str, Any]:
    parsed: dict[str, Any] = json.loads(JsonFormatter(SERVICE_NAME).format(record))
    return parsed


def test_each_line_is_json_with_the_required_fields() -> None:
    record = logging.LogRecord("app", logging.WARNING, "f.py", 1, "solde %s", ("bas",), None)

    entry = format_record(record)

    assert entry["level"] == "WARNING"
    assert entry["service"] == SERVICE_NAME
    assert entry["logger"] == "app"
    assert entry["message"] == "solde bas"
    assert entry["timestamp"].endswith("+00:00")
    assert "correlationId" not in entry


def test_extra_fields_are_added_to_the_line() -> None:
    record = logging.LogRecord("app", logging.INFO, "f.py", 1, "ordre", None, None)
    record.orderId = "ord-1"

    assert format_record(record)["orderId"] == "ord-1"


def test_exceptions_are_written_in_the_line() -> None:
    try:
        raise ValueError("montant négatif")
    except ValueError:
        record = logging.LogRecord("app", logging.ERROR, "f.py", 1, "échec", None, None)
        record.exc_info = sys.exc_info()

    assert "montant négatif" in format_record(record)["exception"]


def test_lines_written_during_a_request_carry_its_correlation_id(
    client: TestClient, captured_logs: io.StringIO
) -> None:
    client.get("/api/v1/items/7", headers={CORRELATION_ID_HEADER: "abc-123"})

    business_line = next(
        line for line in log_lines(captured_logs) if line["logger"] == "test.items"
    )
    assert business_line["correlationId"] == "abc-123"
    assert business_line["itemId"] == 7


def test_logging_configuration_is_accepted_by_dict_config() -> None:
    logging.config.dictConfig(build_logging_config(SERVICE_NAME, "INFO"))

    handler = logging.getLogger().handlers[0]
    assert isinstance(handler.formatter, JsonFormatter)
