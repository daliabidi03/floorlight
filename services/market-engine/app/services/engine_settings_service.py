"""Réglages du moteur par l'administrateur (ADM-06, ADR-007 D12) : mode des données et rejeu.

Chaque changement :
- est refusé si les réglages ont changé depuis leur lecture (version, 409) ;
- est inscrit dans la boîte d'envoi du journal d'audit, dans la même transaction ;
- est suivi par le fil des prix dans la seconde (il relit la version chaque seconde).
"""

from dataclasses import dataclass
from datetime import date, datetime

from sqlalchemy import Engine, RowMapping, text

from app.domain.engine_settings import EngineSettings, MarketMode
from app.services.audit_outbox import add_to_outbox, new_audit_event
from app.services.candle_repository import CandleRepository
from app.services.errors import ConflictError, RuleViolationError
from app.services.simulation_repository import SimulationRepository
from floorlight_auth import AuthenticatedUser

# Modes proposés à l'administrateur : le Réel différé arrive en tranche 6.
AVAILABLE_MODES = (MarketMode.SIMULATED, MarketMode.HISTORICAL_REPLAY)
AUDIT_ACTION = "SIMULATION_SETTINGS_CHANGED"
AUDIT_TARGET = ("ENGINE_SETTINGS", "market-engine")
NO_VALUE = "—"


@dataclass(frozen=True, slots=True)
class SettingsChange:
    mode: MarketMode
    replay_speed: int
    replay_start_date: date | None
    expected_version: int


@dataclass(frozen=True, slots=True)
class ReplayBounds:
    """Dates de départ possibles : tous les instruments ont un historique ce jour-là."""

    first_day: date | None
    last_day: date | None

    def contains(self, day: date) -> bool:
        return (
            self.first_day is not None
            and self.last_day is not None
            and self.first_day <= day <= self.last_day
        )


@dataclass(frozen=True, slots=True)
class SettingsView:
    settings: EngineSettings
    replay_bounds: ReplayBounds


class EngineSettingsService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def current(self) -> SettingsView:
        return SettingsView(
            SimulationRepository(self.engine).engine_settings(), self.replay_bounds()
        )

    def replay_bounds(self) -> ReplayBounds:
        ranges = CandleRepository(self.engine).history_ranges().values()
        if not ranges:
            return ReplayBounds(None, None)
        return ReplayBounds(
            first_day=max(item.first_day for item in ranges),
            last_day=min(item.last_day for item in ranges),
        )

    def update(
        self,
        change: SettingsChange,
        user: AuthenticatedUser,
        correlation_id: str | None,
        now: datetime,
    ) -> SettingsView:
        self._check_rules(change)
        with self.engine.begin() as connection:
            current = (
                connection.execute(
                    text(
                        """
                    SELECT mode, replay_speed, replay_start_date, version
                    FROM engine_settings WHERE id = 1 FOR UPDATE
                    """
                    )
                )
                .mappings()
                .one()
            )
            if current["version"] != change.expected_version:
                raise ConflictError(
                    "SETTINGS_CHANGED",
                    "Les réglages ont été modifiés entre-temps : rechargez la page, "
                    "puis recommencez.",
                )
            details = _changes(current, change)
            if details:
                connection.execute(
                    text(
                        """
                        UPDATE engine_settings
                        SET mode = :mode, replay_speed = :speed, replay_start_date = :start_date,
                            version = version + 1, updated_by = :user_id, updated_at = :now
                        WHERE id = 1
                        """
                    ),
                    {
                        "mode": change.mode.value,
                        "speed": change.replay_speed,
                        "start_date": change.replay_start_date,
                        "user_id": user.user_id,
                        "now": now,
                    },
                )
                event = new_audit_event(
                    now,
                    user.user_id,
                    sorted(user.roles),
                    AUDIT_ACTION,
                    AUDIT_TARGET,
                    details,
                    correlation_id,
                )
                add_to_outbox(connection, event)
        return self.current()

    def _check_rules(self, change: SettingsChange) -> None:
        if change.mode not in AVAILABLE_MODES:
            raise RuleViolationError(
                "MODE_NOT_AVAILABLE",
                "Le mode Réel différé n'est pas encore disponible (tranche 6 de la Phase 3).",
            )
        if change.mode is not MarketMode.HISTORICAL_REPLAY:
            return
        if change.replay_start_date is None:
            raise RuleViolationError(
                "REPLAY_START_DATE_REQUIRED", "Choisissez la date de départ du rejeu."
            )
        bounds = self.replay_bounds()
        if not bounds.contains(change.replay_start_date):
            raise RuleViolationError(
                "REPLAY_START_DATE_OUT_OF_HISTORY",
                f"Choisissez une date de départ entre le {_french_date(bounds.first_day)} et "
                f"le {_french_date(bounds.last_day)} : l'historique de tous les instruments "
                "la couvre.",
            )


def _changes(current: RowMapping, change: SettingsChange) -> dict[str, str]:
    """Valeurs modifiées, « avant → après » : détails de l'action d'audit (aucune donnée
    personnelle)."""
    before = {
        "mode": str(current["mode"]),
        "replaySpeed": str(current["replay_speed"]),
        "replayStartDate": _iso(current["replay_start_date"]),
    }
    after = {
        "mode": change.mode.value,
        "replaySpeed": str(change.replay_speed),
        "replayStartDate": _iso(change.replay_start_date),
    }
    return {
        name: f"{before[name]} → {after[name]}" for name in after if before[name] != after[name]
    }


def _iso(day: date | None) -> str:
    return NO_VALUE if day is None else day.isoformat()


def _french_date(day: date | None) -> str:
    return NO_VALUE if day is None else day.strftime("%d/%m/%Y")
