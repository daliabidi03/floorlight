"""« Données IA » lit ce que couvre l'historique, source par source (ADM-04, ADR-028 D14)."""

from collections.abc import Iterator
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine, text

from app.core.config import Settings
from app.main import create_app
from floorlight_auth import get_access_token_verifier
from floorlight_auth.testing import TokenFactory

SERVICE_TOKEN = "jeton-de-service-des-tests"  # noqa: S105 : jeton jetable des tests
ROUTE = "/internal/v1/history/coverage"
INTERNAL = {"Authorization": f"Bearer {SERVICE_TOKEN}"}


@pytest.fixture
def engine_api(service_settings: Settings, token_factory: TokenFactory) -> Iterator[TestClient]:
    settings = service_settings.model_copy(update={"internal_api_token": SERVICE_TOKEN})
    app = create_app(settings)
    app.dependency_overrides[get_access_token_verifier] = token_factory.verifier
    with TestClient(app) as client:
        yield client


@pytest.fixture
def two_histories(database_engine: Engine) -> Iterator[None]:
    """Deux instruments de la même source : leurs séances et leurs dates s'additionnent."""
    with database_engine.begin() as connection:
        saved = connection.execute(text("SELECT * FROM history_ranges")).mappings().all()
        connection.execute(text("DELETE FROM history_ranges"))
        for symbol, first_day, last_day, sessions in (
            ("KO", date(2021, 1, 4), date(2026, 10, 30), 1_400),
            ("AIR", date(2023, 1, 2), date(2026, 11, 2), 900),
        ):
            connection.execute(
                text(
                    "INSERT INTO history_ranges (symbol, first_day, last_day, source, sessions) "
                    "VALUES (:symbol, :first_day, :last_day, 'YAHOO_FINANCE', :sessions)"
                ),
                {
                    "symbol": symbol,
                    "first_day": first_day,
                    "last_day": last_day,
                    "sessions": sessions,
                },
            )
    yield
    with database_engine.begin() as connection:
        connection.execute(text("DELETE FROM history_ranges"))
        for row in saved:
            connection.execute(
                text(
                    "INSERT INTO history_ranges (symbol, first_day, last_day, source, sessions, "
                    "updated_at) VALUES (:symbol, :first_day, :last_day, :source, :sessions, "
                    ":updated_at)"
                ),
                dict(row),
            )


def test_the_coverage_adds_up_the_histories_of_a_source(
    engine_api: TestClient, two_histories: None
) -> None:
    response = engine_api.get(ROUTE, headers=INTERNAL)

    assert response.status_code == 200
    [yahoo] = response.json()
    assert yahoo["source"]["code"] == "YAHOO_FINANCE"
    assert yahoo["source"]["licence"]
    assert (yahoo["instruments"], yahoo["sessions"]) == (2, 2_300)
    assert (yahoo["firstDay"], yahoo["lastDay"]) == ("2021-01-04", "2026-11-02")


def test_the_coverage_is_never_public(engine_api: TestClient) -> None:
    assert engine_api.get(ROUTE).status_code == 401
