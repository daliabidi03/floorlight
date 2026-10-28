"""Schéma de `GET /status` : mode du moteur de marché et état du fil des prix."""

from datetime import date, datetime

from pydantic import Field

from app.domain.engine_settings import MarketMode
from app.domain.quote import DataSource
from app.schemas.catalogue import CamelModel
from app.services.market_status_service import MarketStatusView


class ReplayClockResponse(CamelModel):
    simulated_at: datetime = Field(description="Instant du passé rejoué, au dernier battement")
    speed: int = Field(description="Secondes rejouées par seconde réelle", examples=[60])
    start_date: date = Field(description="Date de départ du rejeu")
    is_finished: bool = Field(description="Le rejeu a atteint la fin de l'historique")


class MarketStatusResponse(CamelModel):
    mode: MarketMode = Field(description="Mode actif : Simulé, Rejeu historique ou Réel différé")
    source: DataSource = Field(description="Origine des prix publiés, pour le badge de données")
    is_feed_running: bool = Field(description="Le fil des prix publie-t-il en ce moment ?")
    is_session_schedule_enforced: bool = Field(
        description="Les horaires de séance sont-ils respectés (sinon : marché ouvert 24 h/24) ?"
    )
    tick_interval_ms: int = Field(
        description="Intervalle entre deux mouvements de prix", examples=[1000]
    )
    heartbeat_at: datetime | None = Field(description="Dernier signe de vie du fil (UTC)")
    replay: ReplayClockResponse | None = Field(
        default=None, description="Horloge du rejeu (mode Rejeu historique seulement)"
    )


def to_market_status_response(view: MarketStatusView) -> MarketStatusResponse:
    return MarketStatusResponse(
        mode=view.mode,
        source=view.source,
        is_feed_running=view.is_feed_running,
        is_session_schedule_enforced=view.is_session_schedule_enforced,
        tick_interval_ms=view.tick_interval_ms,
        heartbeat_at=view.heartbeat_at,
        replay=None
        if view.replay is None
        else ReplayClockResponse(
            simulated_at=view.replay.simulated_at,
            speed=view.replay.speed,
            start_date=view.replay.start_date,
            is_finished=view.replay.is_finished,
        ),
    )
