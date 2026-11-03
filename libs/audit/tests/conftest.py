"""PostgreSQL réel (Testcontainers, Docker requis), avec la table `audit_outbox` du README."""

from collections.abc import Iterator

import pytest
from sqlalchemy import Engine, create_engine, text
from testcontainers.community.postgres import PostgresContainer

# Même image que les services et que core-api (ADR-001)
POSTGRES_IMAGE = "postgres:18.6-alpine"
OUTBOX_TABLE = """
CREATE TABLE audit_outbox (
    id             uuid PRIMARY KEY,
    occurred_at    timestamptz NOT NULL,
    actor_id       uuid NOT NULL,
    actor_roles    text[] NOT NULL,
    action         text NOT NULL CHECK (action ~ '^[A-Z][A-Z_]{2,59}$'),
    target_type    text NOT NULL,
    target_id      text NOT NULL,
    details        jsonb NOT NULL,
    correlation_id text,
    attempts       integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
    last_error     text,
    delivered_at   timestamptz
)
"""


@pytest.fixture(scope="session")
def database() -> Iterator[Engine]:
    with PostgresContainer(POSTGRES_IMAGE, driver="psycopg") as postgres:
        engine = create_engine(postgres.get_connection_url())
        with engine.begin() as connection:
            connection.execute(text(OUTBOX_TABLE))
        yield engine
        engine.dispose()


@pytest.fixture
def empty_outbox(database: Engine) -> Engine:
    with database.begin() as connection:
        connection.execute(text("DELETE FROM audit_outbox"))
    return database
