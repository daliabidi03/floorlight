"""Configuration du service, lue dans les variables d'environnement (aucun secret dans le code)."""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from floorlight_auth import DEFAULT_AUDIENCE, DEFAULT_ISSUER, DEFAULT_JWKS_URL

SERVICE_NAME = "ai-service"
# Préfixe public routé par le gateway (ADR-002 D2) : le service connaît ses propres chemins.
API_PREFIX = "/api/v1/ai"
DATABASE_SCHEMA = "ai"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore", populate_by_name=True)

    service_name: str = SERVICE_NAME
    version: str = Field(default="0.1.0", alias="APP_VERSION")
    environment: str = Field(default="development", alias="APP_ENV")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    # Exemple : postgresql+psycopg://ai_app:<mot de passe>@postgres:5432/floorlight
    database_url: str = Field(alias="DATABASE_URL")
    # Dans un conteneur, le service doit écouter toutes les interfaces du réseau Docker.
    bind_host: str = Field(default="0.0.0.0", alias="BIND_HOST")  # noqa: S104
    port: int = Field(default=8000, alias="PORT")
    # Vérification des jetons d'accès émis par core-api (ADR-005 §1 et §6)
    core_api_jwks_url: str = Field(default=DEFAULT_JWKS_URL, alias="CORE_API_JWKS_URL")
    jwt_issuer: str = Field(default=DEFAULT_ISSUER, alias="JWT_ISSUER")
    jwt_audience: str = Field(default=DEFAULT_AUDIENCE, alias="JWT_AUDIENCE")
    # Historique d'entraînement lu chez market-engine (ADR-028 D3), avec le jeton de service
    market_engine_internal_url: str = Field(
        default="http://market-engine:8000", alias="MARKET_ENGINE_INTERNAL_URL"
    )
    # Journal d'audit livré à core-api (SEC-07) : adresse interne et jeton de service (ADR-002 D10)
    core_api_internal_url: str = Field(
        default="http://core-api:8081", alias="CORE_API_INTERNAL_URL"
    )
    internal_api_token: str | None = Field(default=None, alias="INTERNAL_API_TOKEN")
    # Redis : progression des calculs longs publiée sur `jobs.events` (ADR-002 D8)
    redis_host: str = Field(default="localhost", alias="REDIS_HOST")
    redis_port: int = Field(default=6379, alias="REDIS_PORT")
    redis_password: str | None = Field(default=None, alias="REDIS_PASSWORD")
    # Suivi des entraînements et artefacts des modèles (ADR-028 D2)
    mlflow_tracking_uri: str = Field(default="http://mlflow:5000", alias="MLFLOW_TRACKING_URI")
    # Worker des calculs longs : fichier touché à chaque battement de cœur (ADR-004 §4 ter)
    heartbeat_file: Path | None = Field(default=None, alias="HEARTBEAT_FILE")

    @field_validator("internal_api_token", "redis_password", "heartbeat_file", mode="before")
    @classmethod
    def empty_means_unset(cls, value: object) -> object:
        """Une variable vide dans docker-compose (« ${X:-} ») vaut « non renseignée »."""
        return None if value == "" else value


@lru_cache
def get_settings() -> Settings:
    return Settings()
