from collections.abc import Callable

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_database_probe
from app.core.config import Settings
from app.main import create_app

TEST_VERSION = "9.9.9"
# Jamais contactée : la sonde de base est remplacée par une fausse sonde dans ces tests.
UNUSED_DATABASE_URL = "postgresql+psycopg://test@localhost/unused"


class FakeDatabaseProbe:
    def __init__(self, reachable: bool) -> None:
        self.reachable = reachable

    def is_reachable(self) -> bool:
        return self.reachable


@pytest.fixture
def make_client() -> Callable[[bool], TestClient]:
    def build(database_reachable: bool = True) -> TestClient:
        app = create_app(Settings(DATABASE_URL=UNUSED_DATABASE_URL, APP_VERSION=TEST_VERSION))
        app.dependency_overrides[get_database_probe] = lambda: FakeDatabaseProbe(database_reachable)
        return TestClient(app)

    return build
