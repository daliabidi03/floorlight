"""La Salle des jeux côté administration (EXT-47 à EXT-49, ADR-050 D3 à D5).

L'administrateur règle les niveaux (activé, capital, durée, perte autorisée), ouvre ou ferme un
niveau pour un joueur et remet sa progression à zéro. Chaque action est vérifiée ici, écrite dans
la même transaction que sa trace d'audit, et rien n'est effacé : une remise à zéro écarte les
parties d'avant sans les supprimer.
"""

from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from uuid import UUID

from app.domain.game_room import Level, LevelSettings, adjusted_scenario
from app.domain.scenarios.definition import Scenario
from app.services.audit_outbox import Author, record_action
from app.services.errors import NotFoundError, RuleViolationError
from app.services.game_room_repository import GameRoomRepository, LevelStatistics, PlayerSummary
from app.services.game_room_service import GameOverview, GameRoomService, LevelNotFoundError
from app.services.scenario_service import ScenarioService

LEVEL_TARGET = "GAME_LEVEL"
# Un joueur est un compte : le journal d'audit affiche son pseudonyme
PLAYER_TARGET = "USER"
LEVEL_UPDATED = "GAME_LEVEL_UPDATED"
LEVEL_ENABLED = "GAME_LEVEL_ENABLED"
LEVEL_DISABLED = "GAME_LEVEL_DISABLED"
LEVEL_ACCESS_CHANGED = "GAME_LEVEL_ACCESS_CHANGED"
PROGRESS_RESET = "GAME_PROGRESS_RESET"
NO_STATISTICS = LevelStatistics(players=0, passes=0)


@dataclass(frozen=True, slots=True)
class ManagedLevel:
    """Un niveau, ses réglages, ceux de son scénario, et qui l'a tenté ou réussi."""

    level: Level
    scenario_title: str
    scenario_capital: Decimal
    scenario_session_count: int
    # Une crise réelle garde sa durée : ses séances sont celles qui ont eu lieu
    is_duration_fixed: bool
    statistics: LevelStatistics
    updated_at: datetime | None


@dataclass(frozen=True, slots=True)
class PlayerLevels:
    """Les niveaux d'un joueur vus par l'administrateur : ce que voit le joueur, plus les choix
    faits pour lui (ouvert ou fermé), et la date de sa dernière remise à zéro."""

    owner_id: UUID
    overview: GameOverview
    access: dict[str, bool]
    progress_reset_at: datetime | None


class GameRoomAdministration:
    def __init__(
        self,
        repository: GameRoomRepository,
        scenarios: ScenarioService,
        game_room: GameRoomService,
    ) -> None:
        self.repository = repository
        self.scenarios = scenarios
        self.game_room = game_room

    def levels(self) -> list[ManagedLevel]:
        definitions = self._definitions()
        statistics = self.repository.level_statistics()
        updated = self.repository.levels_updated_at()
        return [
            _managed(level, definitions[level.scenario_code], statistics, updated)
            for level in self.repository.levels()
            if level.scenario_code in definitions
        ]

    def update_level(self, code: str, settings: LevelSettings, author: Author) -> ManagedLevel:
        level = self._level(code)
        scenario = self._definitions().get(level.scenario_code)
        if scenario is None:
            raise NotFoundError("SCENARIO_NOT_FOUND", "Le scénario de ce niveau n'existe plus.")
        if settings.session_count is not None and scenario.history is not None:
            raise RuleViolationError(
                "REAL_LEVEL_DURATION",
                "Une crise réelle garde sa durée : ses séances sont celles qui ont eu lieu.",
            )
        changed = Level(
            code=level.code,
            chapter=level.chapter,
            position=level.position,
            scenario_code=level.scenario_code,
            nature=level.nature,
            max_drawdown=settings.max_drawdown,
            is_enabled=settings.is_enabled,
            capital=settings.capital,
            session_count=settings.session_count,
        )
        try:
            adjusted_scenario(scenario, changed)
        except ValueError as error:
            raise RuleViolationError("LEVEL_SETTINGS", str(error)) from error
        with self.repository.engine.begin() as connection:
            self.repository.update_level(
                connection, code, settings, author.user.user_id, author.now
            )
            record_action(
                connection, author, LEVEL_UPDATED, (LEVEL_TARGET, code), _settings_details(settings)
            )
            if settings.is_enabled != level.is_enabled:
                action = LEVEL_ENABLED if settings.is_enabled else LEVEL_DISABLED
                record_action(connection, author, action, (LEVEL_TARGET, code), {})
        return next(item for item in self.levels() if item.level.code == code)

    def player(self, owner_id: UUID) -> PlayerLevels:
        return PlayerLevels(
            owner_id=owner_id,
            overview=self.game_room.overview(owner_id),
            access=self.repository.access_of(owner_id),
            progress_reset_at=self.repository.reset_at_of(owner_id),
        )

    def set_access(
        self, owner_id: UUID, level_code: str, is_open: bool | None, author: Author
    ) -> PlayerLevels:
        """Ouvre ou ferme un niveau pour ce joueur ; `None` le rend à l'ordre des réussites."""
        self._level(level_code)
        with self.repository.engine.begin() as connection:
            self.repository.set_access(
                connection, owner_id, level_code, is_open, author.user.user_id, author.now
            )
            record_action(
                connection,
                author,
                LEVEL_ACCESS_CHANGED,
                (PLAYER_TARGET, str(owner_id)),
                {"level": level_code, "access": _access_label(is_open)},
            )
        return self.player(owner_id)

    def reset_progress(self, owner_id: UUID, author: Author) -> PlayerLevels:
        with self.repository.engine.begin() as connection:
            self.repository.reset_progress(connection, owner_id, author.user.user_id, author.now)
            record_action(connection, author, PROGRESS_RESET, (PLAYER_TARGET, str(owner_id)), {})
        return self.player(owner_id)

    def players(self) -> list[PlayerSummary]:
        return self.repository.player_summaries()

    def _definitions(self) -> dict[str, Scenario]:
        return {stored.scenario.code: stored.scenario for stored in self.scenarios.playable()}

    def _level(self, code: str) -> Level:
        level = next((item for item in self.repository.levels() if item.code == code), None)
        if level is None:
            raise LevelNotFoundError
        return level


def _managed(
    level: Level,
    scenario: Scenario,
    statistics: dict[str, LevelStatistics],
    updated: dict[str, datetime],
) -> ManagedLevel:
    return ManagedLevel(
        level=level,
        scenario_title=scenario.title,
        scenario_capital=scenario.capital,
        scenario_session_count=scenario.session_count,
        is_duration_fixed=scenario.history is not None,
        statistics=statistics.get(level.code, NO_STATISTICS),
        updated_at=updated.get(level.code),
    )


def _settings_details(settings: LevelSettings) -> dict[str, str]:
    return {
        "enabled": "oui" if settings.is_enabled else "non",
        "maxDrawdown": f"{settings.max_drawdown:.4f}",
        "capital": "scénario" if settings.capital is None else str(settings.capital),
        "sessions": "scénario" if settings.session_count is None else str(settings.session_count),
    }


def _access_label(is_open: bool | None) -> str:
    if is_open is None:
        return "ordre des réussites"
    return "ouvert" if is_open else "fermé"
