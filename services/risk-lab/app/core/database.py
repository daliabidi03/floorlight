"""Accès technique à PostgreSQL : moteur SQLAlchemy et sonde de disponibilité."""

import logging
from typing import Protocol

from sqlalchemy import Engine, create_engine, text
from sqlalchemy.exc import SQLAlchemyError

_logger = logging.getLogger(__name__)

CONNECT_TIMEOUT_SECONDS = 3


def create_database_engine(database_url: str) -> Engine:
    return create_engine(
        database_url,
        pool_pre_ping=True,
        connect_args={"connect_timeout": CONNECT_TIMEOUT_SECONDS},
    )


class DatabaseProbe(Protocol):
    def is_reachable(self) -> bool: ...


class SqlAlchemyDatabaseProbe:
    """Vérifie que la base répond à une requête triviale."""

    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def is_reachable(self) -> bool:
        try:
            with self.engine.connect() as connection:
                connection.execute(text("SELECT 1"))
        except SQLAlchemyError as error:
            _logger.warning("base de données injoignable", extra={"error": type(error).__name__})
            return False
        return True
