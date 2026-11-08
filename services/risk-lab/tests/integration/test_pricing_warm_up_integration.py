"""Modèles de tarification préparés au démarrage : les marges restent sous le délai du gateway."""

import logging
from datetime import timedelta
from uuid import uuid4

import pytest
from sqlalchemy import Engine, create_engine

from app.ml.pricing_models import Algorithm
from app.services.pricing_repository import PricingRepository
from app.services.pricing_service import (
    fitted_model,
    forget_fitted_models,
    prepared_model_count,
    warm_up_pricing_models,
)
from tests.integration.conftest import FIXED_NOW

VARIABLES = ["driver_age", "bonus_malus"]
SEED = 20261108
UNREACHABLE_DATABASE_URL = "postgresql+psycopg://test@127.0.0.1:9/absente?connect_timeout=1"


def _store(engine: Engine, algorithm: str, seed: int, minutes_ago: int) -> None:
    PricingRepository(engine).insert(
        uuid4(),
        uuid4(),
        f"Modèle {algorithm}",
        algorithm,
        {"variables": VARIABLES, "seed": seed},
        "run",
        FIXED_NOW - timedelta(minutes=minutes_ago),
    )


@pytest.mark.usefixtures("clean_tables")
def test_the_latest_recipes_come_once_each_newest_first(database_engine: Engine) -> None:
    _store(database_engine, "GLM", SEED, minutes_ago=30)
    _store(database_engine, "GLM", SEED, minutes_ago=10)
    _store(database_engine, "TWEEDIE", SEED, minutes_ago=20)

    recipes = PricingRepository(database_engine).latest_recipes(limit=6)

    assert recipes == [
        ("GLM", tuple(VARIABLES), SEED),
        ("TWEEDIE", tuple(VARIABLES), SEED),
    ]


@pytest.mark.usefixtures("clean_tables")
def test_warm_up_fits_the_stored_models_so_the_first_request_finds_them_ready(
    database_engine: Engine,
) -> None:
    _store(database_engine, "GLM", SEED, minutes_ago=5)
    forget_fitted_models()

    assert warm_up_pricing_models(database_engine) == 1

    assert prepared_model_count() == 1
    fitted_model(Algorithm.GLM, tuple(VARIABLES), SEED)
    # Déjà prêt : la requête n'a rien ajusté de plus
    assert prepared_model_count() == 1


def test_an_unreachable_database_is_reported_and_leaves_fitting_on_demand(
    caplog: pytest.LogCaptureFixture,
) -> None:
    engine = create_engine(UNREACHABLE_DATABASE_URL)

    with caplog.at_level(logging.WARNING):
        assert warm_up_pricing_models(engine) == 0

    assert "base injoignable" in caplog.text
    engine.dispose()
