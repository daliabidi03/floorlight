"""« Modèles IA » (ADM-07) : les versions du score des actifs et leur activation, auditée."""

from uuid import UUID

from sqlalchemy import Engine

from app.domain.asset_score_model import AssetScoreVersion
from app.services.asset_score_repository import AssetScoreRepository
from app.services.errors import NotFoundError
from floorlight_audit import Author, record_action


class AssetScoreModelNotFoundError(NotFoundError):
    def __init__(self, model_id: UUID) -> None:
        super().__init__("ASSET_SCORE_MODEL_NOT_FOUND", f"Version de modèle inconnue : {model_id}.")


class AssetScoreAdminService:
    def __init__(self, engine: Engine, models: AssetScoreRepository) -> None:
        self.engine = engine
        self.models = models

    def list_versions(self) -> list[AssetScoreVersion]:
        return self.models.list_all()

    def activate(self, author: Author, model_id: UUID) -> AssetScoreVersion:
        """La version devient celle qui note les instruments ; l'ancienne reste gardée."""
        model = self.models.find(model_id)
        if model is None:
            raise AssetScoreModelNotFoundError(model_id)
        if not model.is_active:
            with self.engine.begin() as connection:
                self.models.activate(connection, model)
                record_action(
                    connection,
                    author,
                    "AI_MODEL_ACTIVATED",
                    ("ASSET_SCORE_MODEL", f"Score des actifs v{model.version}"),
                    {"version": str(model.version)},
                )
        activated = self.models.find(model_id)
        if activated is None:
            raise AssetScoreModelNotFoundError(model_id)
        return activated
