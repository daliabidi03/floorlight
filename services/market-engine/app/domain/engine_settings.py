"""Réglages du moteur de marché (ADM-06) : mode des données, cadence, horaires de séance."""

from dataclasses import dataclass
from datetime import date, datetime
from enum import StrEnum


class MarketMode(StrEnum):
    """Les 3 modes du moteur (CLAUDE.md §5), toujours affichés dans l'interface."""

    SIMULATED = "SIMULATED"
    HISTORICAL_REPLAY = "HISTORICAL_REPLAY"
    REAL_DELAYED = "REAL_DELAYED"


# Valeurs par défaut, rétablies par « Réinitialiser » (ADR-022 D11) : celles des migrations
# (mode Réel différé depuis la 0015, ADR-010 ; rejeu à 60 secondes par seconde depuis la 0003)
DEFAULT_MODE = MarketMode.REAL_DELAYED
DEFAULT_REPLAY_SPEED = 60


@dataclass(frozen=True, slots=True)
class SettingsVersions:
    """Versions relues chaque seconde par le fil des prix : réglages, paramètres des modèles."""

    settings: int
    parameters: int


@dataclass(frozen=True, slots=True)
class EngineSettings:
    mode: MarketMode
    tick_interval_ms: int
    is_session_schedule_enforced: bool
    replay_speed: int
    replay_start_date: date | None
    version: int
    updated_at: datetime
    parameters_version: int = 1

    @property
    def tick_interval_seconds(self) -> float:
        return self.tick_interval_ms / 1000

    def is_outdated_by(self, latest: SettingsVersions) -> bool:
        """Vrai si le fil doit se reconstruire : réglages changés, ou paramètres des modèles
        changés hors rejeu. Le rejeu ne s'en sert pas : il continue, sans perdre sa position."""
        if latest.settings != self.version:
            return True
        return (
            self.mode is not MarketMode.HISTORICAL_REPLAY
            and latest.parameters != self.parameters_version
        )
