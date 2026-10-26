"""Observabilité commune des services Python de Floorlight (NFR-05)."""

from fastapi import FastAPI

from floorlight_observability.access_log import AccessLogMiddleware
from floorlight_observability.correlation import (
    CORRELATION_ID_HEADER,
    CorrelationIdMiddleware,
    current_correlation_id,
)
from floorlight_observability.json_logging import JsonFormatter, build_logging_config
from floorlight_observability.metrics import HttpMetrics, MetricsMiddleware

__all__ = [
    "CORRELATION_ID_HEADER",
    "HttpMetrics",
    "JsonFormatter",
    "build_logging_config",
    "current_correlation_id",
    "instrument_app",
]


def instrument_app(app: FastAPI) -> HttpMetrics:
    """Branche correlation-id, journal d'accès et métriques sur une application FastAPI.

    Starlette exécute en premier le dernier middleware ajouté : le correlation-id est donc
    fixé avant le journal d'accès et les métriques.
    """
    metrics = HttpMetrics()
    app.add_route("/metrics", metrics.endpoint, include_in_schema=False)
    app.add_middleware(MetricsMiddleware, metrics=metrics)
    app.add_middleware(AccessLogMiddleware)
    app.add_middleware(CorrelationIdMiddleware)
    return metrics
