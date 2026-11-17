"""Chaque route de market-engine pour chaque rôle, plus le visiteur (EXT-130, ADR-086)."""

from fastapi import FastAPI

from floorlight_auth.role_matrix import route_matrix_failures
from floorlight_auth.testing import TokenFactory

MIN_PROTECTED_ROUTES = 60


def test_every_route_refuses_a_role_without_its_permission_and_the_visitor(
    app: FastAPI, token_factory: TokenFactory
) -> None:
    checked, failures = route_matrix_failures(app, token_factory)

    assert checked >= MIN_PROTECTED_ROUTES
    assert failures == []
