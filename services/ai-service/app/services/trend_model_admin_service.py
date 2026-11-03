"""« Modèles IA » (ADM-07) : les versions, leurs mesures, et l'activation d'une version, auditée."""

from uuid import UUID

from sqlalchemy import Engine

from app.domain.trend_model import TrendModelVersion
from app.services.errors import NotFoundError
from app.services.trend_model_repository import TrendModelRepository
from floorlight_audit import Author, record_action


class TrendModelNotFoundError(NotFoundError):
    def __init__(self, model_id: UUID) -> None:
        super().__init__("TREND_MODEL_NOT_FOUND", f"Version de modèle inconnue : {model_id}.")


class TrendModelAdminService:
    def __init__(self, engine: Engine, models: TrendModelRepository) -> None:
        self.engine = engine
        self.models = models

    def list_versions(self) -> list[TrendModelVersion]:
        return self.models.list_all()

    def activate(self, author: Author, model_id: UUID) -> TrendModelVersion:
        """La version devient celle qui prédit pour son instrument ; l'ancienne reste gardée."""
        model = self.models.find(model_id)
        if model is None:
            raise TrendModelNotFoundError(model_id)
        if not model.is_active:
            with self.engine.begin() as connection:
                self.models.activate(connection, model)
                record_action(
                    connection,
                    author,
                    "AI_MODEL_ACTIVATED",
                    ("TREND_MODEL", f"{model.symbol} v{model.version}"),
                    {"symbol": model.symbol, "version": str(model.version)},
                )
        activated = self.models.find(model_id)
        if activated is None:
            raise TrendModelNotFoundError(model_id)
        return activated
