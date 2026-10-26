from collections.abc import Callable

from fastapi.testclient import TestClient
from sqlalchemy import create_engine

from app.core.config import API_PREFIX, SERVICE_NAME
from app.core.database import SqlAlchemyDatabaseProbe, create_database_engine
from app.services.health_service import check_health

from .conftest import TEST_VERSION, FakeDatabaseProbe

HEALTH_PATH = f"{API_PREFIX}/health"


def test_service_is_up_when_the_database_answers(
    make_client: Callable[[bool], TestClient],
) -> None:
    response = make_client(True).get(HEALTH_PATH)

    assert response.status_code == 200
    assert response.json() == {
        "status": "UP",
        "service": SERVICE_NAME,
        "version": TEST_VERSION,
        "checks": {"database": "UP"},
    }


def test_service_is_down_with_503_when_the_database_does_not_answer(
    make_client: Callable[[bool], TestClient],
) -> None:
    response = make_client(False).get(HEALTH_PATH)

    assert response.status_code == 503
    assert response.json()["status"] == "DOWN"
    assert response.json()["checks"] == {"database": "DOWN"}


def test_overall_status_is_down_as_soon_as_one_dependency_is_down() -> None:
    report = check_health(SERVICE_NAME, TEST_VERSION, FakeDatabaseProbe(reachable=False))

    assert report.status == "DOWN"


def test_probe_reports_a_database_that_answers() -> None:
    probe = SqlAlchemyDatabaseProbe(create_engine("sqlite://"))

    assert probe.is_reachable() is True


def test_probe_reports_an_unreachable_database_without_raising() -> None:
    closed_port_url = "postgresql+psycopg://nobody:nothing@127.0.0.1:1/none"
    probe = SqlAlchemyDatabaseProbe(create_database_engine(closed_port_url))

    assert probe.is_reachable() is False
