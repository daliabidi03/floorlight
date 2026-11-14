"""Appels internes entre services (ADR-002 D10) : jeton de service, jamais exposé au navigateur.

Les routes `/internal/v1/**` ne passent pas par le gateway (ADR-002 D2). core-api les appelle
avec l'en-tête `Authorization: Bearer <INTERNAL_API_TOKEN>`, comparé en temps constant.
"""

import hmac
from typing import Annotated

from fastapi import Depends, Header, Request

from app.core.config import Settings
from app.services.errors import ServiceTokenError, ServiceTokenNotConfiguredError

INTERNAL_PREFIX = "/internal/v1"
BEARER = "Bearer "


def require_service_token(
    request: Request, authorization: Annotated[str | None, Header()] = None
) -> None:
    settings: Settings = request.app.state.settings
    expected = settings.internal_api_token
    if expected is None:
        raise ServiceTokenNotConfiguredError(
            "SERVICE_TOKEN_NOT_CONFIGURED",
            "Le jeton de service n'est pas configuré (INTERNAL_API_TOKEN) : appel interne refusé.",
        )
    presented = (
        authorization[len(BEARER) :] if authorization and authorization.startswith(BEARER) else ""
    )
    if not hmac.compare_digest(presented.encode(), expected.encode()):
        raise ServiceTokenError("SERVICE_TOKEN_INVALID", "Jeton de service absent ou invalide.")


ServiceCaller = Annotated[None, Depends(require_service_token)]
