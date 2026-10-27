"""État du moteur de marché : mode des données et santé du fil des prix."""

import json
from dataclasses import dataclass
from datetime import datetime, timedelta

from redis import Redis
from redis.exceptions import RedisError

from app.domain.engine_settings import MarketMode
from app.domain.quote import DataSource
from app.services.price_feed import SOURCE_OF_MODE
from app.services.quote_channels import HEARTBEAT_TIMEOUT_SECONDS, STATUS_KEY
from app.services.simulation_repository import SimulationRepository


@dataclass(frozen=True, slots=True)
class MarketStatusView:
    mode: MarketMode
    source: DataSource
    is_feed_running: bool
    is_session_schedule_enforced: bool
    tick_interval_ms: int
    heartbeat_at: datetime | None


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
