from collections.abc import Callable

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.api.dependencies import get_database_probe
from app.core.config import Settings
from app.main import create_app
from floorlight_auth import get_access_token_verifier
from floorlight_auth.testing import TokenFactory

TEST_VERSION = "9.9.9"
# Jamais contactée : la sonde de base est remplacée par une fausse sonde dans ces tests.
UNUSED_DATABASE_URL = "postgresql+psycopg://test@localhost/unused"


class FakeDatabaseProbe:
    def __init__(self, reachable: bool) -> None:
        self.reachable = reachable

    def is_reachable(self) -> bool:
        return self.reachable


def build_test_app(token_factory: TokenFactory, database_reachable: bool = True) -> FastAPI:
    app = create_app(
        Settings(
            DATABASE_URL=UNUSED_DATABASE_URL,
            APP_VERSION=TEST_VERSION,
            SNAPSHOT_WARMER_ENABLED=False,
        )
    )
    app.dependency_overrides[get_database_probe] = lambda: FakeDatabaseProbe(database_reachable)
    # Les jetons des tests sont signés par une clé jetable : on lui fait confiance au lieu du
    # JWKS de core-api. Le reste de la vérification (algorithme, iss, aud, dates) est inchangé.
    app.dependency_overrides[get_access_token_verifier] = token_factory.verifier
    return app


@pytest.fixture
def token_factory() -> TokenFactory:
    return TokenFactory()


@pytest.fixture
def app(token_factory: TokenFactory) -> FastAPI:
    return build_test_app(token_factory)


@pytest.fixture
def client(app: FastAPI) -> TestClient:
    return TestClient(app)


@pytest.fixture
def make_client(token_factory: TokenFactory) -> Callable[[bool], TestClient]:
    def build(database_reachable: bool = True) -> TestClient:
        return TestClient(build_test_app(token_factory, database_reachable))

    return build
