"""Schéma de `GET /status` : mode du moteur de marché et état du fil des prix."""

from datetime import date, datetime

from pydantic import Field

from app.domain.engine_settings import MarketMode
from app.domain.provider_health import FallbackReason
from app.domain.quote import DataSource
from app.domain.quote_route import QuoteProvider
from app.schemas.catalogue import CamelModel
from app.services.market_status_service import MarketStatusView


class ReplayClockResponse(CamelModel):
    simulated_at: datetime = Field(description="Instant du passé rejoué, au dernier battement")
    speed: int = Field(description="Secondes rejouées par seconde réelle", examples=[60])
    start_date: date = Field(description="Date de départ du rejeu")
    is_finished: bool = Field(description="Le rejeu a atteint la fin de l'historique")


class ProviderStatusResponse(CamelModel):
    provider: QuoteProvider = Field(description="Fournisseur des cotations réelles")
    name: str = Field(description="Nom affiché", examples=["Yahoo Finance"])
    last_success_at: datetime | None = Field(description="Dernière réponse du fournisseur")
    fallback_reason: FallbackReason | None = Field(
        description="Le fournisseur ne répond plus (quota atteint ou source indisponible) : ses "
        "instruments gardent leur dernier vrai cours, « fil interrompu » (EXT-56)"
    )
    fallback_since: datetime | None
    retry_at: datetime | None = Field(description="Prochain essai du fournisseur pendant le repli")
    instruments: int = Field(default=0, description="Instruments qu'il couvre (EXT-57)")
    real_prices: int = Field(
        default=0, description="Parmi eux, ceux qui ont aujourd'hui un vrai cours publié"
    )
    not_found: list[str] = Field(
        default_factory=list,
        description="Symboles Floorlight que le fournisseur dit ne pas connaître (EXT-59)",
    )


class RealDelayedResponse(CamelModel):
    providers: list[ProviderStatusResponse] = Field(
        description="Chaque fournisseur du mode Réel différé et sa santé"
    )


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
    real_delayed: RealDelayedResponse | None = Field(
        default=None, description="État du fournisseur (mode Réel différé seulement)"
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
        real_delayed=None
        if view.real_delayed is None
        else RealDelayedResponse(
            providers=[
                ProviderStatusResponse(
                    provider=provider.provider,
                    name=provider.name,
                    last_success_at=provider.last_success_at,
                    fallback_reason=provider.fallback_reason,
                    fallback_since=provider.fallback_since,
                    retry_at=provider.retry_at,
                    instruments=provider.instruments,
                    real_prices=provider.real_prices,
                    not_found=list(provider.not_found),
                )
                for provider in view.real_delayed.providers
            ]
        ),
    )
