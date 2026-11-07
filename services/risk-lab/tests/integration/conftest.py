"""Une vraie base PostgreSQL pour les tests d'intégration (Testcontainers)."""

import os
from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Engine, create_engine, text
from testcontainers.postgres import PostgresContainer

from app.core.config import Settings, get_settings
from app.main import create_app
from floorlight_auth import get_access_token_verifier
from floorlight_auth.testing import TokenFactory

POSTGRES_IMAGE = "postgres:18.6-alpine"
SERVICE_ROLE_PASSWORD = "mot-de-passe-des-tests"  # noqa: S105 : base jetable
FIXED_NOW = datetime(2026, 11, 6, 9, 0, tzinfo=UTC)
SERVICE_ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture(scope="session")
def database_url() -> Iterator[str]:
    with PostgresContainer(POSTGRES_IMAGE, dbname="floorlight", driver="psycopg") as postgres:
        administrator = create_engine(postgres.get_connection_url())
        with administrator.begin() as connection:
            connection.execute(
                text(f"CREATE ROLE risklab_app LOGIN PASSWORD '{SERVICE_ROLE_PASSWORD}'")
            )
            connection.execute(text("CREATE SCHEMA risklab AUTHORIZATION risklab_app"))
            connection.execute(text("ALTER ROLE risklab_app SET search_path = risklab"))
            # Comme infra/postgres/init : aucun droit par défaut, donc pas de table temporaire
            connection.execute(text("REVOKE ALL ON DATABASE floorlight FROM PUBLIC"))
            connection.execute(text("GRANT CONNECT ON DATABASE floorlight TO risklab_app"))
        administrator.dispose()
        host = postgres.get_container_host_ip()
        port = postgres.get_exposed_port(5432)
        url = f"postgresql+psycopg://risklab_app:{SERVICE_ROLE_PASSWORD}@{host}:{port}/floorlight"
        os.environ["DATABASE_URL"] = url
        get_settings.cache_clear()
        command.upgrade(Config(SERVICE_ROOT / "alembic.ini"), "head")
        get_settings.cache_clear()
        yield url


@pytest.fixture(scope="session")
def database_engine(database_url: str) -> Iterator[Engine]:
    engine = create_engine(database_url)
    yield engine
    engine.dispose()


@pytest.fixture
def clean_tables(database_engine: Engine) -> None:
    with database_engine.begin() as connection:
        connection.execute(
            text(
                "TRUNCATE stress_model_comparisons, stress_scenarios, stress_scenario_states, "
                "stress_test_runs, stress_thresholds, audit_outbox, insurance_products, "
                "pricing_models, claim_models, actuarial_studies, jobs "
                "CASCADE"
            )
        )


@pytest.fixture
def integration_app(
    database_url: str, token_factory: TokenFactory, clean_tables: None
) -> Iterator[FastAPI]:
    app = create_app(Settings(DATABASE_URL=database_url))
    app.dependency_overrides[get_access_token_verifier] = token_factory.verifier
    app.state.clock = lambda: FIXED_NOW
    yield app


@pytest.fixture
def api(integration_app: FastAPI) -> Iterator[TestClient]:
    with TestClient(integration_app) as client:
        yield client


@pytest.fixture
def authorization(token_factory: TokenFactory) -> Callable[..., dict[str, str]]:
    def header(*permissions: str, subject: str | None = None) -> dict[str, str]:
        arguments: dict[str, Any] = {} if subject is None else {"sub": subject}
        token = token_factory.issue(
            roles=["ANALYST"],
            permissions=list(permissions) or ["stress_test:run"],
            accountType="CLIENT",
            **arguments,
        )
        return {"Authorization": f"Bearer {token}"}

    return header
