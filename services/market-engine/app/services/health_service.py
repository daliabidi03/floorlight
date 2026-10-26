"""Cas d'usage « état du service » : UP seulement si toutes ses dépendances répondent."""

from app.core.database import DatabaseProbe
from app.schemas.health import ComponentStatus, HealthResponse


def check_health(service_name: str, version: str, database: DatabaseProbe) -> HealthResponse:
    checks: dict[str, ComponentStatus] = {
        "database": "UP" if database.is_reachable() else "DOWN",
    }
    overall: ComponentStatus = "UP" if all(state == "UP" for state in checks.values()) else "DOWN"
    return HealthResponse(status=overall, service=service_name, version=version, checks=checks)
