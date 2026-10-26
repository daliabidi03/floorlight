"""Logs JSON sur une ligne (NFR-05) : un objet par événement, lisible par une machine.

Chaque ligne contient l'horodatage UTC, le niveau, le service, le message et, pendant
une requête, le correlation-id. Les champs passés avec `extra={...}` sont ajoutés tels quels.
"""

import json
import logging
from datetime import UTC, datetime
from typing import Any

from floorlight_observability.correlation import current_correlation_id

# Attributs internes de LogRecord : tout le reste vient de `extra={...}`.
_STANDARD_RECORD_ATTRIBUTES = frozenset(
    vars(logging.LogRecord("", 0, "", 0, "", None, None)).keys() | {"message", "asctime"}
)


class JsonFormatter(logging.Formatter):
    """Transforme un événement de log en une ligne JSON."""

    def __init__(self, service_name: str) -> None:
        super().__init__()
        self.service_name = service_name

    def format(self, record: logging.LogRecord) -> str:
        entry: dict[str, Any] = {
            "timestamp": datetime.fromtimestamp(record.created, tz=UTC).isoformat(),
            "level": record.levelname,
            "service": self.service_name,
            "logger": record.name,
            "message": record.getMessage(),
        }
        correlation_id = current_correlation_id()
        if correlation_id is not None:
            entry["correlationId"] = correlation_id
        entry.update(_extra_fields(record))
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, ensure_ascii=False, default=str)


def _extra_fields(record: logging.LogRecord) -> dict[str, Any]:
    return {
        key: value
        for key, value in vars(record).items()
        if key not in _STANDARD_RECORD_ATTRIBUTES and not key.startswith("_")
    }


def build_logging_config(service_name: str, level: str) -> dict[str, Any]:
    """Configuration `logging.config.dictConfig` : application et uvicorn en JSON sur stdout."""
    handler_names = ["stdout"]
    return {
        "version": 1,
        "disable_existing_loggers": False,
        "formatters": {"json": {"()": JsonFormatter, "service_name": service_name}},
        "handlers": {
            "stdout": {
                "class": "logging.StreamHandler",
                "formatter": "json",
                "stream": "ext://sys.stdout",
            }
        },
        "root": {"level": level, "handlers": handler_names},
        "loggers": {
            "uvicorn": {"level": level, "handlers": handler_names, "propagate": False},
            # Le journal d'accès est écrit par AccessLogMiddleware, avec le correlation-id.
            "uvicorn.access": {"level": "WARNING", "handlers": handler_names, "propagate": False},
        },
    }
