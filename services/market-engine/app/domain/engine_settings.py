"""Réglages du moteur de marché (ADM-06) : mode des données, cadence, horaires de séance."""

from dataclasses import dataclass
from datetime import date, datetime
from enum import StrEnum


class MarketMode(StrEnum):
    """Les 3 modes du moteur (CLAUDE.md §5), toujours affichés dans l'interface."""

    SIMULATED = "SIMULATED"
    HISTORICAL_REPLAY = "HISTORICAL_REPLAY"
    REAL_DELAYED = "REAL_DELAYED"


@dataclass(frozen=True, slots=True)
class EngineSettings:
    mode: MarketMode
    tick_interval_ms: int
    is_session_schedule_enforced: bool
    replay_speed: int
    replay_start_date: date | None
    version: int
    updated_at: datetime

    @property
    def tick_interval_seconds(self) -> float:
        return self.tick_interval_ms / 1000
