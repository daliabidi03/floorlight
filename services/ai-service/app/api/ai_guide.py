"""Route du guide de l'IA des marchés (EXT-73) : quelle IA, ses modèles, ses seuils.

Réservée à `ai:use`, comme la prédiction et les signaux qu'elle explique.
"""

from fastapi import APIRouter, Depends

from app.core.config import API_PREFIX
from app.schemas.ai_guide import AiGuideResponse, to_ai_guide
from floorlight_auth import PERMISSION_RESPONSES, require_permission

PERMISSION = "ai:use"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Guide de l'IA"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/guide",
    operation_id="getAiGuide",
    summary="Quelle IA, comment elle prévoit, ses cinq modèles et les seuils de ses signaux",
    response_model=AiGuideResponse,
)
def get_ai_guide() -> AiGuideResponse:
    return to_ai_guide()
