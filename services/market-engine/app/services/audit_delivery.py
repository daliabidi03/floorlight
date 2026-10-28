"""Livraison de la boîte d'envoi au journal d'audit chaîné de core-api (ADR-007 D12).

Toutes les 2 secondes, le worker envoie les actions en attente à
`POST /internal/v1/audit-events`, avec le jeton de service `INTERNAL_API_TOKEN` (ADR-002 D10).
Livraison au moins une fois : core-api ignore une action déjà reçue (même identifiant). Une
action refusée ou non livrée reste en attente et repart au tour suivant.
"""

import asyncio
import logging
from datetime import UTC, datetime

import httpx2
from sqlalchemy import Engine
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import Settings
from app.services.audit_outbox import AuditEvent, AuditOutbox

_logger = logging.getLogger(__name__)

DELIVERY_INTERVAL_SECONDS = 2.0
BATCH_SIZE = 50
TIMEOUT_SECONDS = 5.0
AUDIT_EVENTS_PATH = "/internal/v1/audit-events"
# En-têtes de l'appelant interne (porte le jeton de service) et du correlation-id (NFR-05)
INTERNAL_CALLER_HEADER = "X-Internal-Token"
CORRELATION_HEADER = "X-Correlation-Id"


def deliver_pending(outbox: AuditOutbox, client: httpx2.Client, token: str) -> int:
    """Envoie les actions en attente ; rend le nombre d'actions livrées."""
    delivered = 0
    for event in outbox.pending(BATCH_SIZE):
        try:
            response = client.post(
                AUDIT_EVENTS_PATH, json=event.to_message(), headers=_headers(event, token)
            )
        except httpx2.HTTPError as error:
            outbox.record_failure(event.id, type(error).__name__)
            _logger.warning("journal d'audit injoignable", extra={"error": type(error).__name__})
            break  # core-api injoignable : inutile d'essayer les suivantes maintenant
        if response.is_success:
            outbox.mark_delivered(event.id, datetime.now(UTC))
            delivered += 1
        else:
            outbox.record_failure(event.id, f"HTTP {response.status_code}")
            _logger.error(
                "action d'audit refusée par core-api",
                extra={"eventId": str(event.id), "status": response.status_code},
            )
    return delivered


def _headers(event: AuditEvent, token: str) -> dict[str, str]:
    headers = {INTERNAL_CALLER_HEADER: token}
    if event.correlation_id is not None:
        headers[CORRELATION_HEADER] = event.correlation_id
    return headers


async def deliver_audit_events_forever(
    engine: Engine, settings: Settings, stop: asyncio.Event
) -> None:
    """Boucle de livraison du worker, jusqu'à l'arrêt du processus."""
    token = settings.internal_api_token
    if token is None:
        _logger.warning("INTERNAL_API_TOKEN absent : les actions d'audit restent en attente")
        return
    outbox = AuditOutbox(engine)
    with httpx2.Client(base_url=settings.core_api_internal_url, timeout=TIMEOUT_SECONDS) as client:
        while not stop.is_set():
            try:
                await asyncio.to_thread(deliver_pending, outbox, client, token)
            except SQLAlchemyError as error:
                _logger.warning("boîte d'envoi illisible", extra={"error": type(error).__name__})
            try:
                await asyncio.wait_for(stop.wait(), timeout=DELIVERY_INTERVAL_SECONDS)
            except TimeoutError:
                continue
