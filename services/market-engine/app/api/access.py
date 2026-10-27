"""Route `GET /api/v1/market/access` : ce que le service sait de l'appelant.

Elle vérifie toute la chaîne d'authentification (navigateur → gateway → service) : le jeton est
revérifié ici, et le service renvoie l'utilisateur, les rôles et les permissions qu'il y a lus.
"""

from fastapi import APIRouter

from app.api.dependencies import AppSettings
from app.core.config import API_PREFIX
from app.schemas.access import AccessResponse
from app.services.access_service import describe_access
from floorlight_auth import CurrentUser

router = APIRouter(prefix=API_PREFIX, tags=["Accès"])


@router.get(
    "/access",
    operation_id="getMarketEngineAccess",
    summary="Ce que le service sait de l'appelant : utilisateur, rôles, permissions",
    response_model=AccessResponse,
)
def get_access(user: CurrentUser, settings: AppSettings) -> AccessResponse:
    return describe_access(settings.service_name, user)
