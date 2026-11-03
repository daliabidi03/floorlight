"""Chaque lecture publique porte son en-tête de cache (ADR-029 D2) : le navigateur et tout cache
partagé la gardent quelques secondes ou minutes, au lieu de la redemander au service."""

from fastapi import FastAPI
from fastapi.routing import RouteContext, iter_route_contexts

from app.api.public_cache import PRICES_MAX_AGE_SECONDS, REFERENCE_MAX_AGE_SECONDS
from app.core.config import API_PREFIX

PUBLIC_PREFIX = f"{API_PREFIX}/public/"
CACHE_DEPENDENCY = "set_cache_header"


def public_reads(app: FastAPI) -> list[RouteContext]:
    """Les routes `GET /public/…`, routeurs inclus dépliés (le parcours du contrat OpenAPI)."""
    return [
        route
        for route in iter_route_contexts(app.routes)
        if (route.path or "").startswith(PUBLIC_PREFIX) and "GET" in (route.methods or set())
    ]


def declares_cache(route: RouteContext) -> bool:
    return any(
        dependency.call is not None and getattr(dependency.call, "__name__", "") == CACHE_DEPENDENCY
        for dependency in route.dependant.dependencies
    )


def test_every_public_read_declares_its_cache(app: FastAPI) -> None:
    routes = public_reads(app)

    assert routes, "au moins une lecture publique est attendue"
    assert [route.path for route in routes if not declares_cache(route)] == []


def test_prices_are_kept_seconds_and_references_minutes() -> None:
    assert PRICES_MAX_AGE_SECONDS == 15
    assert REFERENCE_MAX_AGE_SECONDS == 300
