"""Identifiant de corrélation `X-Correlation-Id`, suivi de bout en bout (NFR-05, ADR-002 D11).

Le gateway crée l'identifiant ; chaque service le relit, le garde pendant la requête
(pour l'écrire dans chaque ligne de log) et le renvoie dans la réponse.
"""

import re
import uuid
from contextvars import ContextVar

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

CORRELATION_ID_HEADER = "X-Correlation-Id"

# Lettres, chiffres et tirets uniquement : un identifiant reçu ne peut pas injecter de faux logs.
_SAFE_CORRELATION_ID = re.compile(r"[A-Za-z0-9-]{1,64}")

_current_correlation_id: ContextVar[str | None] = ContextVar("correlation_id", default=None)


def current_correlation_id() -> str | None:
    """Identifiant de la requête en cours, ou None en dehors d'une requête."""
    return _current_correlation_id.get()


def resolve_correlation_id(received: str | None) -> str:
    """Garde l'identifiant reçu s'il est sûr ; sinon en crée un nouveau."""
    if received is not None and _SAFE_CORRELATION_ID.fullmatch(received):
        return received
    return str(uuid.uuid4())


class CorrelationIdMiddleware:
    """Middleware ASGI : fixe le correlation-id de chaque requête HTTP."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        correlation_id = resolve_correlation_id(Headers(scope=scope).get(CORRELATION_ID_HEADER))
        token = _current_correlation_id.set(correlation_id)

        async def send_with_correlation_id(message: Message) -> None:
            if message["type"] == "http.response.start":
                MutableHeaders(scope=message)[CORRELATION_ID_HEADER] = correlation_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_correlation_id)
        finally:
            _current_correlation_id.reset(token)
