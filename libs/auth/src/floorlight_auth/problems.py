"""Réponses d'erreur au format Problem Details (RFC 9457), en français, avec un `code` stable.

Même format que le gateway et core-api (ADR-005 §6) : l'interface réagit au `code`
(`UNAUTHENTICATED`, `FORBIDDEN`…) sans dépendre du texte affiché.
"""

from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from floorlight_auth.errors import (
    AuthenticationError,
    AuthenticationUnavailableError,
    PermissionDeniedError,
)

PROBLEM_JSON_MEDIA_TYPE = "application/problem+json"


class ProblemDetail(BaseModel):
    """Corps d'une réponse d'erreur (RFC 9457)."""

    model_config = ConfigDict(frozen=True)

    type: str = Field(default="about:blank", description="Type d'erreur (RFC 9457)")
    title: str = Field(description="Résumé de l'erreur, en français")
    status: int = Field(description="Code de statut HTTP")
    detail: str = Field(description="Explication pour l'utilisateur, en français")
    code: str = Field(description="Code stable, lu par l'interface")


UNAUTHENTICATED_PROBLEM = ProblemDetail(
    title="Non authentifié",
    status=status.HTTP_401_UNAUTHORIZED,
    detail="Jeton d'accès absent, expiré ou invalide. Reconnectez-vous.",
    code="UNAUTHENTICATED",
)
UNAVAILABLE_PROBLEM = ProblemDetail(
    title="Authentification indisponible",
    status=status.HTTP_503_SERVICE_UNAVAILABLE,
    detail=(
        "Impossible de vérifier le jeton d'accès pour le moment. Réessayez dans quelques instants."
    ),
    code="AUTHENTICATION_UNAVAILABLE",
)


def forbidden_problem(permission: str) -> ProblemDetail:
    return ProblemDetail(
        title="Accès refusé",
        status=status.HTTP_403_FORBIDDEN,
        detail=f"Permission requise : {permission}.",
        code="FORBIDDEN",
    )


def problem_response(problem: ProblemDetail, headers: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(
        problem.model_dump(),
        status_code=problem.status,
        headers=headers,
        media_type=PROBLEM_JSON_MEDIA_TYPE,
    )


async def unauthenticated_response(_request: Request, _error: AuthenticationError) -> JSONResponse:
    # RFC 6750 : une réponse 401 indique le schéma d'authentification attendu.
    return problem_response(UNAUTHENTICATED_PROBLEM, headers={"WWW-Authenticate": "Bearer"})


async def forbidden_response(_request: Request, error: PermissionDeniedError) -> JSONResponse:
    return problem_response(forbidden_problem(error.permission))


async def unavailable_response(
    _request: Request, _error: AuthenticationUnavailableError
) -> JSONResponse:
    return problem_response(UNAVAILABLE_PROBLEM)


def register_problem_handlers(app: FastAPI) -> None:
    """Transforme les erreurs d'authentification et d'autorisation en réponses 401, 403 et 503."""
    app.exception_handler(AuthenticationError)(unauthenticated_response)
    app.exception_handler(PermissionDeniedError)(forbidden_response)
    app.exception_handler(AuthenticationUnavailableError)(unavailable_response)


def _documented(description: str, example: ProblemDetail) -> dict[str, Any]:
    content = {"schema": ProblemDetail.model_json_schema(), "example": example.model_dump()}
    return {"description": description, "content": {PROBLEM_JSON_MEDIA_TYPE: content}}


# Réponses d'erreur décrites dans le contrat OpenAPI (le client TypeScript en est généré).
AUTHENTICATION_RESPONSES: dict[int | str, dict[str, Any]] = {
    status.HTTP_401_UNAUTHORIZED: _documented(
        "Jeton d'accès absent, expiré ou invalide", UNAUTHENTICATED_PROBLEM
    ),
    status.HTTP_503_SERVICE_UNAVAILABLE: _documented(
        "Clés publiques de core-api momentanément illisibles", UNAVAILABLE_PROBLEM
    ),
}
PERMISSION_RESPONSES: dict[int | str, dict[str, Any]] = {
    status.HTTP_403_FORBIDDEN: _documented(
        "Permission manquante", forbidden_problem("<permission>")
    ),
}
