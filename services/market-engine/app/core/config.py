"""Configuration du service, lue dans les variables d'environnement (aucun secret dans le code)."""

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from floorlight_auth import DEFAULT_AUDIENCE, DEFAULT_ISSUER, DEFAULT_JWKS_URL

SERVICE_NAME = "market-engine"
# Préfixe public routé par le gateway (ADR-002 D2) : le service connaît ses propres chemins.
API_PREFIX = "/api/v1/market"
DATABASE_SCHEMA = "market"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(extra="ignore", populate_by_name=True)

    service_name: str = SERVICE_NAME
    version: str = Field(default="0.1.0", alias="APP_VERSION")
    environment: str = Field(default="development", alias="APP_ENV")
    log_level: str = Field(default="INFO", alias="LOG_LEVEL")
    # Exemple : postgresql+psycopg://market_app:<mot de passe>@postgres:5432/floorlight
    database_url: str = Field(alias="DATABASE_URL")
    # Dans un conteneur, le service doit écouter toutes les interfaces du réseau Docker.
    bind_host: str = Field(default="0.0.0.0", alias="BIND_HOST")  # noqa: S104
    port: int = Field(default=8000, alias="PORT")
    # Vérification des jetons d'accès émis par core-api (ADR-005 §1 et §6)
    core_api_jwks_url: str = Field(default=DEFAULT_JWKS_URL, alias="CORE_API_JWKS_URL")
    jwt_issuer: str = Field(default=DEFAULT_ISSUER, alias="JWT_ISSUER")
    jwt_audience: str = Field(default=DEFAULT_AUDIENCE, alias="JWT_AUDIENCE")
    # Redis : publication des cotations (ADR-002 D5)
    redis_host: str = Field(default="localhost", alias="REDIS_HOST")
    redis_port: int = Field(default=6379, alias="REDIS_PORT")
    redis_password: str | None = Field(default=None, alias="REDIS_PASSWORD")
    # Horaires de séance imposés par la configuration, au-dessus du réglage de l'administrateur :
    # « ignored » pour la CI et les démonstrations (le marché bouge 24 h sur 24). Vide : le réglage.
    market_session_hours: Literal["enforced", "ignored"] | None = Field(
        default=None, alias="MARKET_SESSION_HOURS"
    )
    # Graine du hasard de la simulation : fixée, deux lancements donnent les mêmes prix.
    simulation_seed: int | None = Field(default=None, alias="SIMULATION_SEED")
    # Livraison du journal d'audit à core-api (ADR-007 D12) : adresse interne et jeton de service
    # (ADR-002 D10), généré par « task env ». Sans jeton, les actions attendent dans la boîte
    # d'envoi : rien n'est perdu.
    core_api_internal_url: str = Field(
        default="http://core-api:8081", alias="CORE_API_INTERNAL_URL"
    )
    internal_api_token: str | None = Field(default=None, alias="INTERNAL_API_TOKEN")
    # Processus de fond (market-feed, news-feed) : fichier touché à chaque battement de cœur, dont
    # la vérification de santé de Docker lit la date sans lancer Python (ADR-004 §4 ter).
    heartbeat_file: Path | None = Field(default=None, alias="HEARTBEAT_FILE")
    # Préparateur des réponses de l'accueil (EXT-92, ADR-068) : actif dans le service ; les tests
    # le coupent pour garder la base de données à eux
    is_snapshot_warmer_enabled: bool = Field(default=True, alias="SNAPSHOT_WARMER_ENABLED")
    # Mesures du chapitre « Sous le capot » de la page d'accueil, lues dans Prometheus (ADR-015 D6)
    prometheus_url: str = Field(default="http://prometheus:9090", alias="PROMETHEUS_URL")
    # `task data:download` : la SEC exige une adresse de contact dans l'en-tête de chaque requête
    # (« Fair Access », ADR-014). Celle de la personne qui installe Floorlight ; vide, les comptes
    # de la SEC ne sont pas téléchargés et l'instantané de la base reste en place.
    sec_contact_email: str | None = Field(
        default=None, alias="SEC_CONTACT_EMAIL", pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    )

    @field_validator(
        "market_session_hours",
        "simulation_seed",
        "redis_password",
        "internal_api_token",
        "heartbeat_file",
        "sec_contact_email",
        mode="before",
    )
    @classmethod
    def empty_means_unset(cls, value: object) -> object:
        """Une variable vide dans docker-compose (« ${X:-} ») vaut « non renseignée »."""
        return None if value == "" else value

    @property
    def session_hours_override(self) -> bool | None:
        """True / False si la configuration impose les horaires, None si le réglage décide."""
        if self.market_session_hours is None:
            return None
        return self.market_session_hours == "enforced"


@lru_cache
def get_settings() -> Settings:
    return Settings()
