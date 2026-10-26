"""Exécution des migrations Alembic dans le schéma du service, avec des logs JSON."""

import logging.config

from alembic import context
from sqlalchemy import create_engine

from app.core.config import DATABASE_SCHEMA, get_settings
from floorlight_observability import build_logging_config

settings = get_settings()
logging.config.dictConfig(build_logging_config(settings.service_name, settings.log_level))

# Aucun modèle SQLAlchemy pour l'instant : les migrations sont écrites à la main.
target_metadata = None


def run_migrations_offline() -> None:
    context.configure(
        url=settings.database_url,
        target_metadata=target_metadata,
        literal_binds=True,
        version_table_schema=DATABASE_SCHEMA,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_engine(settings.database_url)
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            version_table_schema=DATABASE_SCHEMA,
        )
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
