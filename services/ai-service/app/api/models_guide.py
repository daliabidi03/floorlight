"""Route du guide de la page « Modèles d'IA » (EXT-80), réservée à `ai_model:manage`."""

from fastapi import APIRouter, Depends

from app.core.config import API_PREFIX
from app.schemas.models_guide import ModelsGuideResponse, to_models_guide
from floorlight_auth import PERMISSION_RESPONSES, require_permission

PERMISSION = "ai_model:manage"

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Guide de l'IA"],
    dependencies=[Depends(require_permission(PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/models-guide",
    operation_id="getModelsGuide",
    summary="Pourquoi la page Modèles d'IA, quand s'en servir, critères de choix des modèles",
    response_model=ModelsGuideResponse,
)
def get_models_guide() -> ModelsGuideResponse:
    return to_models_guide()
