"""PostgreSQL réel (Testcontainers, Docker requis), avec la table `jobs` du README."""

from collections.abc import Iterator

import pytest
from sqlalchemy import Engine, create_engine, text
from testcontainers.community.postgres import PostgresContainer

# Même image que les services et que core-api (ADR-001)
POSTGRES_IMAGE = "postgres:18.6-alpine"
JOBS_TABLE = """
CREATE TABLE jobs (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL,
    kind text NOT NULL,
    status text NOT NULL
        CHECK (status IN ('QUEUED', 'RUNNING', 'SUCCEEDED', 'FAILED', 'CANCELLED')),
    progress smallint NOT NULL CHECK (progress BETWEEN 0 AND 100),
    message text NOT NULL,
    parameters jsonb NOT NULL,
    result_id uuid,
    error text,
    is_cancel_requested boolean NOT NULL,
    created_at timestamptz NOT NULL,
    started_at timestamptz,
    heartbeat_at timestamptz,
    finished_at timestamptz
)
"""


@pytest.fixture(scope="session")
def database() -> Iterator[Engine]:
    with PostgresContainer(POSTGRES_IMAGE, driver="psycopg") as postgres:
        engine = create_engine(postgres.get_connection_url())
        with engine.begin() as connection:
            connection.execute(text(JOBS_TABLE))
        yield engine
        engine.dispose()


@pytest.fixture
def engine(database: Engine) -> Engine:
    """Chaque test part d'une table vide."""
    with database.begin() as connection:
        connection.execute(text("TRUNCATE jobs"))
    return database
