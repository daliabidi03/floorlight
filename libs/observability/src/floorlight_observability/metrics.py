"""Métriques Prometheus des requêtes HTTP (NFR-05).

Même nom et mêmes étiquettes que Spring Boot (`http_server_requests_seconds`, avec `method`,
`uri`, `status`) : un seul tableau Grafana suffit pour tous les services, Java comme Python.
"""

import time

from prometheus_client import CONTENT_TYPE_LATEST, CollectorRegistry, Histogram, generate_latest
from starlette.requests import Request
from starlette.responses import Response
from starlette.types import ASGIApp, Message, Receive, Scope, Send

# Étiquette des chemins inconnus (404) : évite qu'une URL au hasard crée une nouvelle série.
UNKNOWN_ROUTE = "UNKNOWN"


class HttpMetrics:
    """Regroupe les métriques HTTP d'un service et sert le point `/metrics`."""

    def __init__(self, registry: CollectorRegistry | None = None) -> None:
        self.registry = registry if registry is not None else CollectorRegistry()
        self.request_duration = Histogram(
            "http_server_requests_seconds",
            "Durée des requêtes HTTP, en secondes",
            ["method", "uri", "status"],
            registry=self.registry,
        )

    def observe(self, method: str, uri: str, status: int, duration_seconds: float) -> None:
        self.request_duration.labels(method=method, uri=uri, status=str(status)).observe(
            duration_seconds
        )

    async def endpoint(self, _request: Request) -> Response:
        return Response(generate_latest(self.registry), media_type=CONTENT_TYPE_LATEST)


class MetricsMiddleware:
    """Middleware ASGI : mesure la durée de chaque requête, étiquetée par modèle de route."""

    def __init__(self, app: ASGIApp, metrics: HttpMetrics) -> None:
        self.app = app
        self.metrics = metrics

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        started_at = time.perf_counter()
        status_code = 500

        async def send_and_remember_status(message: Message) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_and_remember_status)
        finally:
            self.metrics.observe(
                method=scope["method"],
                uri=route_template(scope),
                status=status_code,
                duration_seconds=time.perf_counter() - started_at,
            )


def route_template(scope: Scope) -> str:
    """Modèle de la route appelée (ex. `/api/v1/market/instruments/{symbol}`), pas l'URL réelle.

    Le routeur écrit la route choisie dans `scope["route"]`. Pour que son chemin soit complet,
    chaque `APIRouter` déclare lui-même son préfixe (`APIRouter(prefix=...)`).
    """
    route = scope.get("route")
    path = getattr(route, "path", None)
    return path if isinstance(path, str) else UNKNOWN_ROUTE
