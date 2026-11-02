"""Schémas de `GET` et `PUT /engine-settings` : mode des données et rejeu (ADM-06)."""

from datetime import date, datetime

from pydantic import Field

from app.domain.engine_settings import DEFAULT_MODE, DEFAULT_REPLAY_SPEED, MarketMode
from app.schemas.catalogue import CamelModel
from app.services.engine_settings_service import AVAILABLE_MODES, SettingsView

MIN_REPLAY_SPEED = 1
MAX_REPLAY_SPEED = 1_000


class EngineSettingsResponse(CamelModel):
    mode: MarketMode = Field(description="Mode actif des données")
    available_modes: list[MarketMode] = Field(description="Modes que l'on peut choisir aujourd'hui")
    replay_speed: int = Field(description="Vitesse du rejeu : secondes rejouées par seconde")
    default_mode: MarketMode = Field(description="Mode par défaut, rétabli par « Réinitialiser »")
    default_replay_speed: int = Field(description="Vitesse du rejeu par défaut")
    min_replay_speed: int = Field(description="Vitesse du rejeu la plus lente permise")
    max_replay_speed: int = Field(description="Vitesse du rejeu la plus rapide permise")
    replay_start_date: date | None = Field(description="Date de départ du rejeu")
    replay_available_from: date | None = Field(
        description="Première date de départ possible (historique de tous les instruments)"
    )
    replay_available_to: date | None = Field(description="Dernière date de départ possible")
    tick_interval_ms: int
    is_session_schedule_enforced: bool
    version: int = Field(description="À renvoyer avec une modification (contrôle des conflits)")
    updated_at: datetime


class EngineSettingsUpdate(CamelModel):
    mode: MarketMode
    replay_speed: int = Field(ge=MIN_REPLAY_SPEED, le=MAX_REPLAY_SPEED, examples=[60])
    replay_start_date: date | None = Field(default=None, examples=["2020-03-02"])
    version: int = Field(ge=1, description="Version lue : 409 si les réglages ont changé depuis")


def to_engine_settings_response(view: SettingsView) -> EngineSettingsResponse:
    settings = view.settings
    return EngineSettingsResponse(
        mode=settings.mode,
        available_modes=list(AVAILABLE_MODES),
        replay_speed=settings.replay_speed,
        default_mode=DEFAULT_MODE,
        default_replay_speed=DEFAULT_REPLAY_SPEED,
        min_replay_speed=MIN_REPLAY_SPEED,
        max_replay_speed=MAX_REPLAY_SPEED,
        replay_start_date=settings.replay_start_date,
        replay_available_from=view.replay_bounds.first_day,
        replay_available_to=view.replay_bounds.last_day,
        tick_interval_ms=settings.tick_interval_ms,
        is_session_schedule_enforced=settings.is_session_schedule_enforced,
        version=settings.version,
        updated_at=settings.updated_at,
    )
