"""Erreurs du service au format Problem Details (RFC 9457), comme core-api et le gateway.

- erreur métier (`ServiceError`) : son statut, son `code` et sa phrase ;
- paramètre invalide : 400 `VALIDATION_FAILED`, avec la liste des champs en cause.
"""

from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.services.errors import ServiceError
from floorlight_auth import ProblemDetail
from floorlight_auth.problems import PROBLEM_JSON_MEDIA_TYPE, problem_response


class FieldError(BaseModel):
    field: str = Field(description="Paramètre ou champ en cause", examples=["assetClass"])
    message: str = Field(description="Ce qui ne va pas, en français")


class ValidationProblem(ProblemDetail):
    errors: list[FieldError]


def register_service_problem_handlers(app: FastAPI) -> None:
    app.exception_handler(ServiceError)(_service_error_response)
    app.exception_handler(RequestValidationError)(_validation_error_response)


async def _service_error_response(_request: Request, error: ServiceError) -> JSONResponse:
    return problem_response(
        ProblemDetail(title=error.title, status=error.status, detail=error.detail, code=error.code)
    )


async def _validation_error_response(
    _request: Request, error: RequestValidationError
) -> JSONResponse:
    problem = ValidationProblem(
        title="Requête invalide",
        status=status.HTTP_400_BAD_REQUEST,
        detail="Un paramètre de la requête est invalide.",
        code="VALIDATION_FAILED",
        errors=[
            FieldError(field=_field_name(issue["loc"]), message=_french_message(issue))
            for issue in error.errors()
        ],
    )
    return JSONResponse(
        problem.model_dump(),
        status_code=problem.status,
        media_type=PROBLEM_JSON_MEDIA_TYPE,
    )


def _field_name(location: tuple[Any, ...]) -> str:
    """Nom du paramètre en cause : « specs » pour un élément de liste (pas son rang « 0 »)."""
    names = [str(part) for part in location if isinstance(part, str)]
    return names[-1] if names else str(location[-1])


def _french_message(issue: Any) -> str:
    kind = issue.get("type", "")
    if kind == "string_pattern_mismatch":
        return "Format invalide."
    if kind == "enum":
        expected = str(issue.get("ctx", {}).get("expected", "")).replace(" or ", " ou ")
        return f"Valeur inconnue (attendu : {expected})."
    if kind == "missing":
        return "Valeur obligatoire."
    if kind == "value_error":
        # Message écrit en français par le validateur (ex. un indicateur mal écrit)
        return str(issue.get("msg", "")).removeprefix("Value error, ")
    return "Valeur invalide."


# Réponses d'erreur décrites dans le contrat OpenAPI (le client TypeScript en est généré).
VALIDATION_RESPONSES: dict[int | str, dict[str, Any]] = {
    status.HTTP_400_BAD_REQUEST: {"model": ValidationProblem, "description": "Paramètre invalide"},
}
NOT_FOUND_RESPONSES: dict[int | str, dict[str, Any]] = {
    status.HTTP_404_NOT_FOUND: {"model": ProblemDetail, "description": "Ressource introuvable"},
}
UNAVAILABLE_RESPONSES: dict[int | str, dict[str, Any]] = {
    status.HTTP_503_SERVICE_UNAVAILABLE: {
        "model": ProblemDetail,
        "description": "Une source du service ne répond pas (historique, registre des modèles)",
    },
}
