"""Protégé par défaut (ADR-005 §6) : sans jeton, seule la santé répond.

Les routes de l'API sont celles du préfixe routé par le gateway. `/metrics`, `/docs` et
`/openapi.json` restent hors de ce préfixe : seul le réseau Docker interne y accède.
"""

import re

from fastapi import FastAPI
from fastapi.routing import iter_route_contexts
from fastapi.testclient import TestClient

from app.core.config import API_PREFIX

HEALTH_PATH = f"{API_PREFIX}/health"
PUBLIC_PATHS = {HEALTH_PATH}
# `{symbol}`, `{job_id}`… : remplacés par une valeur quelconque, la requête doit échouer avant.
PATH_PARAMETER = re.compile(r"\{[^}]+\}")


def api_routes(app: FastAPI) -> list[tuple[str, str]]:
    """(méthode, chemin) de chaque route de l'API, routeurs inclus dépliés, quel que soit son type.

    `iter_route_contexts` est le parcours qu'utilise FastAPI pour écrire le contrat OpenAPI.
    """
    found: list[tuple[str, str]] = []
    for route in iter_route_contexts(app.routes):
        path = route.path or ""
        if path.startswith(API_PREFIX):
            found.extend((method, path) for method in sorted(route.methods or {"GET"}))
    return found


def test_health_stays_public(client: TestClient) -> None:
    assert client.get(HEALTH_PATH).status_code == 200


def test_every_other_api_route_requires_a_token(app: FastAPI, client: TestClient) -> None:
    protected = [(method, path) for method, path in api_routes(app) if path not in PUBLIC_PATHS]

    assert protected, "au moins une route protégée est attendue"
    for method, path in protected:
        response = client.request(method, PATH_PARAMETER.sub("1", path))
        assert response.status_code == 401, f"{method} {path} répond sans jeton d'accès"
