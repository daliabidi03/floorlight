"""Schéma de `GET /status` : mode du moteur de marché et état du fil des prix."""

from datetime import datetime

from pydantic import Field

from app.domain.engine_settings import MarketMode
from app.domain.quote import DataSource
from app.schemas.catalogue import CamelModel
from app.services.market_status_service import MarketStatusView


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


def to_market_status_response(view: MarketStatusView) -> MarketStatusResponse:
    return MarketStatusResponse(
        mode=view.mode,
        source=view.source,
        is_feed_running=view.is_feed_running,
        is_session_schedule_enforced=view.is_session_schedule_enforced,
        tick_interval_ms=view.tick_interval_ms,
        heartbeat_at=view.heartbeat_at,
    )
