"""État du moteur de marché : mode des données et santé du fil des prix."""

import json
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from redis import Redis
from redis.exceptions import RedisError

from app.domain.engine_settings import MarketMode
from app.domain.provider_health import FallbackReason
from app.domain.quote import DataSource
from app.domain.quote_route import QuoteProvider
from app.services.price_feed import SOURCE_OF_MODE
from app.services.quote_channels import HEARTBEAT_TIMEOUT_SECONDS, STATUS_KEY
from app.services.simulation_repository import SimulationRepository


@dataclass(frozen=True, slots=True)
class ReplayClockView:
    """Horloge du rejeu publiée par le fil : instant virtuel au dernier battement de cœur."""

    simulated_at: datetime
    speed: int
    start_date: date
    is_finished: bool


@dataclass(frozen=True, slots=True)
class ProviderView:
    """État d'un fournisseur publié par le fil en mode Réel différé (ADR-007 D17, ADR-010)."""

    provider: QuoteProvider
    name: str
    last_success_at: datetime | None
    fallback_reason: FallbackReason | None
    fallback_since: datetime | None
    retry_at: datetime | None
    # Instruments couverts et ceux qui ont un vrai cours (EXT-57) ; 0 pour un fil plus ancien
    instruments: int = 0
    real_prices: int = 0
    # Symboles inconnus du fournisseur (EXT-59)
    not_found: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class RealDelayedView:
    providers: list[ProviderView]


@dataclass(frozen=True, slots=True)
class MarketStatusView:
    mode: MarketMode
    source: DataSource
    is_feed_running: bool
    is_session_schedule_enforced: bool
    tick_interval_ms: int
    heartbeat_at: datetime | None
    replay: ReplayClockView | None = None
    real_delayed: RealDelayedView | None = None

    def market_time(self, now: datetime) -> datetime:
        """Heure des marchés : l'instant virtuel en rejeu (prolongé depuis le dernier battement
        de cœur, à la vitesse du rejeu), sinon l'heure réelle."""
        if self.replay is None or self.heartbeat_at is None or not self.is_feed_running:
            return now
        if self.replay.is_finished:
            return self.replay.simulated_at
        elapsed = (now - self.heartbeat_at).total_seconds()
        return self.replay.simulated_at + timedelta(seconds=elapsed * self.replay.speed)


class MarketStatusService:
    def __init__(self, redis: Redis, repository: SimulationRepository) -> None:
        self.redis = redis
        self.repository = repository

    def current(self, now: datetime) -> MarketStatusView:
        """État publié par le fil ; s'il se tait depuis trop longtemps, il est déclaré arrêté."""
        published = self._published_status()
        if published is not None:
            heartbeat_at = datetime.fromisoformat(str(published["heartbeatAt"]))
            mode = MarketMode(str(published["mode"]))
            return MarketStatusView(
                mode=mode,
                source=DataSource(str(published["source"])),
                is_feed_running=now - heartbeat_at < timedelta(seconds=HEARTBEAT_TIMEOUT_SECONDS),
                is_session_schedule_enforced=bool(published["isSessionScheduleEnforced"]),
                tick_interval_ms=int(str(published["tickIntervalMs"])),
                heartbeat_at=heartbeat_at,
                replay=_replay_clock(published.get("replay")),
                real_delayed=_real_delayed(published.get("realDelayed")),
            )
        settings = self.repository.engine_settings()
        return MarketStatusView(
            mode=settings.mode,
            source=SOURCE_OF_MODE[settings.mode],
            is_feed_running=False,
            is_session_schedule_enforced=settings.is_session_schedule_enforced,
            tick_interval_ms=settings.tick_interval_ms,
            heartbeat_at=None,
        )

    def _published_status(self) -> dict[str, object] | None:
        try:
            message = self.redis.get(STATUS_KEY)
        except RedisError:
            return None
        if not isinstance(message, str):
            return None
        status: dict[str, object] = json.loads(message)
        return status


def _replay_clock(published: object) -> ReplayClockView | None:
    if not isinstance(published, dict):
        return None
    return ReplayClockView(
        simulated_at=datetime.fromisoformat(str(published["simulatedAt"])),
        speed=int(str(published["speed"])),
        start_date=date.fromisoformat(str(published["startDate"])),
        is_finished=bool(published["isFinished"]),
    )


def _real_delayed(published: object) -> RealDelayedView | None:
    if not isinstance(published, dict):
        return None
    providers = published.get("providers")
    if not isinstance(providers, list):
        return None
    return RealDelayedView([_provider(item) for item in providers if isinstance(item, dict)])


def _provider(published: dict[str, object]) -> ProviderView:
    def moment(key: str) -> datetime | None:
        value = published.get(key)
        return None if value is None else datetime.fromisoformat(str(value))

    reason = published.get("fallbackReason")
    return ProviderView(
        provider=QuoteProvider(str(published["provider"])),
        name=str(published["name"]),
        last_success_at=moment("lastSuccessAt"),
        fallback_reason=None if reason is None else FallbackReason(str(reason)),
        fallback_since=moment("fallbackSince"),
        retry_at=moment("retryAt"),
        instruments=int(str(published.get("instruments", 0))),
        real_prices=int(str(published.get("realPrices", 0))),
        not_found=_symbols(published.get("notFound")),
    )


def _symbols(value: object) -> tuple[str, ...]:
    """Liste de symboles publiée ; vide si le fil, plus ancien, ne la publie pas."""
    return tuple(str(item) for item in value) if isinstance(value, list) else ()
