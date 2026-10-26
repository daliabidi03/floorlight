"""Route `GET /api/v1/market/health` : utilisée par Docker, le gateway et l'écran Supervision."""

from fastapi import APIRouter, Response, status

from app.api.dependencies import AppSettings, Database
from app.core.config import API_PREFIX
from app.schemas.health import HealthResponse
from app.services.health_service import check_health

# Le routeur porte son préfixe : les métriques voient ainsi le chemin complet de la route.
router = APIRouter(prefix=API_PREFIX, tags=["Santé"])


@router.get(
    "/health",
    operation_id="getMarketEngineHealth",
    summary="État du service et de ses dépendances",
    response_model=HealthResponse,
    responses={status.HTTP_503_SERVICE_UNAVAILABLE: {"model": HealthResponse}},
)
def get_health(response: Response, settings: AppSettings, database: Database) -> HealthResponse:
    report = check_health(settings.service_name, settings.version, database)
    if report.status == "DOWN":
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    return report
