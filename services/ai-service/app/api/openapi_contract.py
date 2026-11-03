"""Contrat OpenAPI exact : il décrit ce que le service répond vraiment.

- FastAPI ajoute d'office une réponse 422 (`HTTPValidationError`) à chaque route qui a des
  paramètres. Ici, un paramètre invalide donne 400 `VALIDATION_FAILED` (`app/api/problems.py`) :
  cette 422 par défaut est retirée, pour que le client TypeScript généré ne s'attende pas à une
  réponse qui n'arrive jamais. Une 422 déclarée par une route (règle métier non respectée,
  Problem Details) est gardée.
- Les erreurs sont envoyées en `application/problem+json` (RFC 9457), comme core-api : le contrat
  le dit aussi.
"""

from typing import Any

from fastapi import FastAPI
from fastapi.openapi.utils import get_openapi

_DEFAULT_VALIDATION_SCHEMAS = ("HTTPValidationError", "ValidationError")
_JSON = "application/json"
_PROBLEM_JSON = "application/problem+json"
_FIRST_ERROR_STATUS = 400


def install_exact_openapi(app: FastAPI) -> None:
    def build_contract() -> dict[str, Any]:
        if app.openapi_schema is None:
            contract = get_openapi(
                title=app.title,
                version=app.version,
                description=app.description,
                routes=app.routes,
            )
            app.openapi_schema = with_problem_media_type(
                without_default_validation_errors(contract)
            )
        return app.openapi_schema

    app.openapi = build_contract  # type: ignore[method-assign]


def without_default_validation_errors(contract: dict[str, Any]) -> dict[str, Any]:
    for operations in contract.get("paths", {}).values():
        for operation in operations.values():
            responses = operation.get("responses", {})
            if _is_default_validation_error(responses.get("422")):
                responses.pop("422")
    schemas = contract.get("components", {}).get("schemas", {})
    for name in _DEFAULT_VALIDATION_SCHEMAS:
        schemas.pop(name, None)
    return contract


def _is_default_validation_error(response: dict[str, Any] | None) -> bool:
    """La 422 ajoutée par FastAPI : son schéma est `HTTPValidationError`."""
    if response is None:
        return False
    schema = response.get("content", {}).get(_JSON, {}).get("schema", {})
    return str(schema.get("$ref", "")).endswith("/HTTPValidationError")


def with_problem_media_type(contract: dict[str, Any]) -> dict[str, Any]:
    for operations in contract.get("paths", {}).values():
        for operation in operations.values():
            for status_code, response in operation.get("responses", {}).items():
                content = response.get("content", {})
                if int(status_code) >= _FIRST_ERROR_STATUS and _JSON in content:
                    content[_PROBLEM_JSON] = content.pop(_JSON)
    return contract
