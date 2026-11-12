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
# Carte de la page d'accueil (EXT-11) : faits publics, sans aucun prix
PUBLIC_PLACES_PATH = f"{API_PREFIX}/public/places"
# Démonstrations de la page d'accueil (ADR-015) : sans état ni cours de fournisseur
PUBLIC_DEMO_PATHS = {
    f"{API_PREFIX}/public/demo/price-path",
    f"{API_PREFIX}/public/demo/execution",
    f"{API_PREFIX}/public/pulse",
    f"{API_PREFIX}/public/sources",
}
# Résumé des marchés d'un visiteur (ADR-022 D1) : sans cours de fournisseur tiers
PUBLIC_OVERVIEW_PATHS = {
    f"{API_PREFIX}/public/overview/summary",
    f"{API_PREFIX}/public/overview/movers",
    f"{API_PREFIX}/public/overview/series/{{symbol}}",
    f"{API_PREFIX}/public/figures",
    f"{API_PREFIX}/public/instruments/search",
    f"{API_PREFIX}/public/news",
    f"{API_PREFIX}/public/overview/strategies",
    f"{API_PREFIX}/public/world-inflation",
    f"{API_PREFIX}/public/economic-calendar",
    f"{API_PREFIX}/public/macro-indicators",
    # Site public (ADR-029 D2) : le catalogue, la fiche et les bougies d'un instrument affichable
    f"{API_PREFIX}/public/instruments/page",
    f"{API_PREFIX}/public/instruments/{{symbol}}",
    f"{API_PREFIX}/public/instruments/{{symbol}}/candles",
}
# Registre des places du monde (EXT-24) : faits publics, sans aucun prix
PUBLIC_REGISTRY_PATHS = {
    f"{API_PREFIX}/public/place-registry",
    f"{API_PREFIX}/public/place-registry/{{mic}}",
}
# Petite image d'un instrument (EXT-65) : un logo ou un drapeau n'est pas un cours
PUBLIC_LOGO_PATH = f"{API_PREFIX}/public/logos/{{symbol}}"
PUBLIC_GAME_ROOM_PATH = f"{API_PREFIX}/public/game-room/figures"
PUBLIC_PATHS = {
    HEALTH_PATH,
    PUBLIC_PLACES_PATH,
    *PUBLIC_DEMO_PATHS,
    *PUBLIC_OVERVIEW_PATHS,
    *PUBLIC_REGISTRY_PATHS,
    PUBLIC_LOGO_PATH,
    PUBLIC_GAME_ROOM_PATH,
}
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


INTERNAL_PREFIX = "/internal/v1"
SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests


def internal_routes(app: FastAPI) -> list[tuple[str, str]]:
    found: list[tuple[str, str]] = []
    for route in iter_route_contexts(app.routes):
        path = route.path or ""
        if path.startswith(INTERNAL_PREFIX):
            found.extend((method, path) for method in sorted(route.methods or {"GET"}))
    return found


def test_every_internal_route_requires_the_service_token(app: FastAPI) -> None:
    app.state.settings = app.state.settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    client = TestClient(app)
    routes = internal_routes(app)

    assert routes, "au moins une route interne est attendue"
    for method, path in routes:
        url = PATH_PARAMETER.sub("1", path)
        without = client.request(method, url)
        # Un jeton d'accès d'utilisateur n'ouvre pas les routes internes
        wrong = client.request(method, url, headers={"Authorization": "Bearer autre-chose"})
        assert (without.status_code, wrong.status_code) == (401, 401), f"{method} {path}"
        assert without.json()["code"] == "SERVICE_TOKEN_INVALID"


def test_without_a_configured_service_token_internal_calls_are_refused(app: FastAPI) -> None:
    app.state.settings = app.state.settings.model_copy(update={"internal_api_token": None})
    client = TestClient(app)

    response = client.get(f"{INTERNAL_PREFIX}/instruments", headers={"Authorization": "Bearer x"})

    assert (response.status_code, response.json()["code"]) == (503, "SERVICE_TOKEN_NOT_CONFIGURED")


def test_internal_routes_stay_out_of_the_public_contract(app: FastAPI) -> None:
    assert not [path for path in app.openapi()["paths"] if path.startswith(INTERNAL_PREFIX)]
