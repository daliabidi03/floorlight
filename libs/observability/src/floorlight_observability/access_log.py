"""Journal d'accès : une ligne de log JSON par requête HTTP (méthode, chemin, statut, durée)."""

import logging
import time

from starlette.types import ASGIApp, Message, Receive, Scope, Send

_logger = logging.getLogger("floorlight.access")

# Appelés toutes les quelques secondes par Docker et Prometheus : inutile de les journaliser.
_SILENT_PATH_SUFFIXES = ("/health", "/metrics")

MILLISECONDS_PER_SECOND = 1000


class AccessLogMiddleware:
    """Middleware ASGI : journalise chaque requête HTTP une fois la réponse partie."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        path: str = scope.get("path", "")
        if scope["type"] != "http" or path.endswith(_SILENT_PATH_SUFFIXES):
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
            duration_ms = (time.perf_counter() - started_at) * MILLISECONDS_PER_SECOND
            _logger.info(
                "requête traitée",
                extra={
                    "method": scope["method"],
                    "path": path,
                    "status": status_code,
                    "durationMs": round(duration_ms, 1),
                },
            )
