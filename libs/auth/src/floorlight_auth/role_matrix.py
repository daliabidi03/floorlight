"""Chaque route d'un service, pour chaque rôle, plus le visiteur (EXT-130, ADR-086).

Pour les tests des services : chaque route qui exige une permission répond 403 à un rôle qui ne
l'a pas, et 401 sans jeton. Les permissions de chaque rôle sont celles de la base de core-api,
recopiées dans ``role_permissions.json`` et vérifiées contre la base par un test de core-api.
"""

import json
import uuid
from collections.abc import Iterator
from importlib.resources import files
from typing import Any

from fastapi import FastAPI
from fastapi.dependencies.models import Dependant
from fastapi.routing import APIRoute

from floorlight_auth.testing import TokenFactory

UNAUTHORIZED = 401
FORBIDDEN = 403
IGNORED_METHODS = {"HEAD", "OPTIONS"}
# « (connecté) » : la route exige un jeton, sans permission particulière
AUTHENTICATED = "(connecté)"


def role_permissions() -> dict[str, frozenset[str]]:
    """Les permissions de chaque rôle (TRADER, INSTRUCTOR, ANALYST, ADMIN)."""
    content = files("floorlight_auth").joinpath("role_permissions.json").read_text("utf-8")
    roles: dict[str, list[str]] = json.loads(content)["roles"]
    return {role: frozenset(permissions) for role, permissions in roles.items()}


def effective_routes(app: FastAPI) -> Iterator[APIRoute]:
    """Les routes réelles, y compris celles des routeurs inclus (gardés paresseux par FastAPI)."""
    for route in app.routes:
        if isinstance(route, APIRoute):
            yield route
        elif hasattr(route, "effective_route_contexts"):
            yield from route.effective_route_contexts()


def required_permissions(dependant: Dependant) -> set[str] | None:
    """Les permissions dont l'une suffit.

    Un ensemble vide : tout compte connecté ; None : route publique.
    """
    found: set[str] = set()
    is_protected = False
    for dependency in dependant.dependencies:
        call: Any = dependency.call
        name = getattr(call, "__name__", "")
        closure = getattr(call, "__closure__", None) or ()
        cells = [cell.cell_contents for cell in closure]
        if name == "check_permission":
            found.update(value for value in cells if isinstance(value, str))
            is_protected = True
        elif name == "check_any_permission":
            for value in cells:
                if isinstance(value, tuple):
                    found.update(value)
            is_protected = True
        elif name == "get_authenticated_user":
            is_protected = True
        nested = required_permissions(dependency)
        if nested is not None:
            found.update(nested)
            is_protected = True
    return found if is_protected else None


def _example_value(annotation: object) -> str:
    """Une valeur du bon type : la validation ne refuse jamais avant la sécurité."""
    if annotation in {int, float}:
        return "1"
    if annotation is uuid.UUID:
        return str(uuid.uuid4())
    return "KO"


def _example_path(route: APIRoute) -> str:
    path = route.path
    for parameter in route.dependant.path_params:
        annotation = getattr(parameter.field_info, "annotation", str)
        value = _example_value(annotation)
        path = path.replace("{" + parameter.name + "}", value).replace(
            "{" + parameter.name + ":path}", value
        )
    return path


def route_matrix_failures(app: FastAPI, token_factory: TokenFactory) -> tuple[int, list[str]]:
    """Le nombre de routes protégées vérifiées, et chaque écart à la règle."""
    from fastapi.testclient import TestClient  # dépendance de test seulement

    client = TestClient(app, raise_server_exceptions=False)
    roles = role_permissions()
    failures: list[str] = []
    checked = 0
    for route in effective_routes(app):
        required = required_permissions(route.dependant)
        if required is None or not route.path.startswith("/api/"):
            continue
        path = _example_path(route)
        for method in sorted((route.methods or set()) - IGNORED_METHODS):
            checked += 1
            label = f"{method} {route.path}"
            anonymous = client.request(method, path).status_code
            if anonymous != UNAUTHORIZED:
                failures.append(f"{label} : visiteur {anonymous} au lieu de 401")
            if not required:
                continue
            for role, permissions in roles.items():
                if required & permissions:
                    continue
                headers = token_factory.authorization_header(
                    roles=[role], permissions=sorted(permissions)
                )
                status = client.request(method, path, headers=headers).status_code
                if status != FORBIDDEN:
                    failures.append(f"{label} : {role} sans la permission reçoit {status}")
    return checked, failures
