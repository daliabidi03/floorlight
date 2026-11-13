"""Base PostgreSQL réelle pour les tests d'intégration (Testcontainers, Docker requis).

Même mise en place qu'en production (infra/postgres/init) : un rôle `market_app` propriétaire du
schéma `market` et rien d'autre, puis les migrations Alembic appliquées par ce rôle.
"""

import os
from collections.abc import Callable, Iterator
from datetime import UTC, datetime

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from redis import Redis
from sqlalchemy import Engine, create_engine, text
from testcontainers.community.postgres import PostgresContainer
from testcontainers.community.redis import RedisContainer

from app.core.config import Settings, get_settings
from app.core.redis_client import create_redis
from app.main import create_app
from floorlight_auth import get_access_token_verifier
from floorlight_auth.testing import TokenFactory

# Mêmes images qu'en développement et que les tests de core-api (ADR-001).
POSTGRES_IMAGE = "postgres:18.6-alpine"
REDIS_IMAGE = "redis:8.10.3-alpine"
REDIS_PASSWORD = "redis-test"  # noqa: S105 : instance jetable, détruite après les tests
SERVICE_ROLE_PASSWORD = "market-test"  # noqa: S105 : base jetable, détruite après les tests
# Mardi 27/10/2026 14:00 UTC : toutes les places de cotation sont en séance.
FIXED_NOW = datetime(2026, 10, 27, 14, tzinfo=UTC)


@pytest.fixture(scope="session")
def database_url() -> Iterator[str]:
    with PostgresContainer(POSTGRES_IMAGE, dbname="floorlight", driver="psycopg") as postgres:
        administrator = create_engine(postgres.get_connection_url())
        with administrator.begin() as connection:
            connection.execute(
                text(f"CREATE ROLE market_app LOGIN PASSWORD '{SERVICE_ROLE_PASSWORD}'")
            )
            connection.execute(text("CREATE SCHEMA market AUTHORIZATION market_app"))
            connection.execute(text("ALTER ROLE market_app SET search_path = market"))
            # Comme infra/postgres/init : aucun droit par défaut, donc pas de table temporaire
            connection.execute(text("REVOKE ALL ON DATABASE floorlight FROM PUBLIC"))
            connection.execute(text("GRANT CONNECT ON DATABASE floorlight TO market_app"))
        administrator.dispose()
        host = postgres.get_container_host_ip()
        port = postgres.get_exposed_port(5432)
        url = f"postgresql+psycopg://market_app:{SERVICE_ROLE_PASSWORD}@{host}:{port}/floorlight"
        _apply_migrations(url)
        yield url


def _apply_migrations(url: str) -> None:
    """`alembic upgrade head`, comme au démarrage du conteneur."""
    os.environ["DATABASE_URL"] = url
    get_settings.cache_clear()
    command.upgrade(Config("alembic.ini"), "head")
    get_settings.cache_clear()


@pytest.fixture(scope="session")
def database_engine(database_url: str) -> Iterator[Engine]:
    engine = create_engine(database_url)
    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def redis_address() -> Iterator[tuple[str, int]]:
    with RedisContainer(REDIS_IMAGE, password=REDIS_PASSWORD) as redis:
        yield redis.get_container_host_ip(), int(redis.get_exposed_port(6379))


@pytest.fixture
def service_settings(database_url: str, redis_address: tuple[str, int]) -> Settings:
    host, port = redis_address
    return Settings(
        DATABASE_URL=database_url,
        REDIS_HOST=host,
        REDIS_PORT=port,
        REDIS_PASSWORD=REDIS_PASSWORD,
        # Chaque test écrit ses données puis lit : le préparateur de l'accueil ne la devance pas
        SNAPSHOT_WARMER_ENABLED=False,
    )


@pytest.fixture
def redis_client(service_settings: Settings) -> Iterator[Redis]:
    client = create_redis(service_settings)
    client.flushdb()
    yield client
    client.close()


@pytest.fixture
def integration_app(service_settings: Settings, token_factory: TokenFactory) -> FastAPI:
    app = create_app(service_settings)
    app.dependency_overrides[get_access_token_verifier] = token_factory.verifier
    app.state.clock = lambda: FIXED_NOW
    return app


@pytest.fixture
def api(integration_app: FastAPI) -> Iterator[TestClient]:
    with TestClient(integration_app) as client:
        yield client


@pytest.fixture
def authorization(token_factory: TokenFactory) -> Callable[..., dict[str, str]]:
    """En-tête d'un trader (market:read) ; d'autres permissions peuvent être passées."""

    def header(*permissions: str) -> dict[str, str]:
        granted = list(permissions) or ["market:read", "order:place", "portfolio:manage"]
        token = token_factory.issue(roles=["TRADER"], permissions=granted, accountType="CLIENT")
        return {"Authorization": f"Bearer {token}"}

    return header


def _in_mode(database_engine: Engine, mode: str) -> Iterator[None]:
    with database_engine.begin() as connection:
        original = connection.execute(text("SELECT mode FROM engine_settings")).scalar_one()
        connection.execute(text("UPDATE engine_settings SET mode = :mode"), {"mode": mode})
    yield
    with database_engine.begin() as connection:
        connection.execute(text("UPDATE engine_settings SET mode = :mode"), {"mode": original})


@pytest.fixture
def simulated_mode(database_engine: Engine) -> Iterator[None]:
    """Mode Simulé le temps du test, quel que soit l'ordre des tests.

    Une base neuve est en Réel différé (migration 0015) : un test qui compte sur le Simulé ne doit
    pas dépendre d'un autre test qui l'aurait choisi avant lui.
    """
    yield from _in_mode(database_engine, "SIMULATED")


@pytest.fixture
def real_delayed_mode(database_engine: Engine) -> Iterator[None]:
    """Mode Réel différé le temps du test, quel que soit l'ordre des tests."""
    yield from _in_mode(database_engine, "REAL_DELAYED")
