"""Les échanges de la Salle des jeux côté administration (EXT-47 à EXT-49)."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import Field

from app.domain.game_room import (
    MAX_ALLOWED_LOSS,
    MIN_ALLOWED_LOSS,
    NATURE_LABELS,
    LevelSettings,
    Nature,
)
from app.domain.scenarios.definition import MAX_CAPITAL, MAX_SESSIONS, MIN_CAPITAL, MIN_SESSIONS
from app.schemas.catalogue import CamelModel
from app.services.game_room_admin_service import ManagedLevel, PlayerLevels
from app.services.game_room_repository import PlayerSummary


class ManagedLevelResponse(CamelModel):
    code: str = Field(examples=["la-bulle"])
    chapter: int
    position: int
    title: str
    nature: Nature
    nature_label: str
    is_enabled: bool
    max_drawdown: float = Field(description="Perte autorisée depuis le plus haut (0,15 = 15 %)")
    capital: Decimal | None = Field(description="Capital du niveau ; nul : celui du scénario")
    session_count: int | None = Field(description="Durée du niveau ; nulle : celle du scénario")
    scenario_capital: Decimal
    scenario_session_count: int
    is_duration_fixed: bool = Field(
        description="Vrai pour une crise réelle : ses séances sont celles qui ont eu lieu"
    )
    players: int = Field(description="Joueurs qui l'ont tenté, parties de test exclues")
    passes: int = Field(description="Joueurs qui l'ont réussi, parties de test exclues")
    updated_at: datetime | None


class LevelSettingsRequest(CamelModel):
    is_enabled: bool
    max_drawdown: float = Field(ge=MIN_ALLOWED_LOSS, le=MAX_ALLOWED_LOSS, examples=[0.15])
    capital: Decimal | None = Field(
        default=None, ge=MIN_CAPITAL, le=MAX_CAPITAL, examples=["100000"]
    )
    session_count: int | None = Field(default=None, ge=MIN_SESSIONS, le=MAX_SESSIONS)

    def to_settings(self) -> LevelSettings:
        return LevelSettings(
            is_enabled=self.is_enabled,
            max_drawdown=self.max_drawdown,
            capital=self.capital,
            session_count=self.session_count,
        )


class LevelAccessRequest(CamelModel):
    is_open: bool | None = Field(
        description="Vrai : ouvert ; faux : fermé ; nul : rendu à l'ordre des réussites"
    )


class PlayerLevelResponse(CamelModel):
    code: str
    position: int
    title: str
    nature_label: str
    is_enabled: bool
    is_open: bool = Field(description="Ce que voit le joueur")
    access: bool | None = Field(description="Le choix de l'administration pour ce joueur ; nul")
    is_passed: bool
    best_score: int | None
    attempts: int


class PlayerLevelsResponse(CamelModel):
    player_id: UUID
    total_score: int
    passed_levels: int
    progress_reset_at: datetime | None
    levels: list[PlayerLevelResponse]


class PlayerSummaryResponse(CamelModel):
    """Résumé d'un joueur pour core-api (EXT-48), depuis sa dernière remise à zéro."""

    player_id: UUID
    levels_played: int
    attempts: int
    passed_levels: int
    total_score: int
    highest_passed_level: str | None
    highest_passed_position: int | None
    time_spent_seconds: int
    last_activity_at: datetime | None
    progress_reset_at: datetime | None


def to_managed_level_response(managed: ManagedLevel) -> ManagedLevelResponse:
    level = managed.level
    return ManagedLevelResponse(
        code=level.code,
        chapter=level.chapter,
        position=level.position,
        title=managed.scenario_title,
        nature=level.nature,
        nature_label=NATURE_LABELS[level.nature],
        is_enabled=level.is_enabled,
        max_drawdown=level.max_drawdown,
        capital=level.capital,
        session_count=level.session_count,
        scenario_capital=managed.scenario_capital,
        scenario_session_count=managed.scenario_session_count,
        is_duration_fixed=managed.is_duration_fixed,
        players=managed.statistics.players,
        passes=managed.statistics.passes,
        updated_at=managed.updated_at,
    )


def to_player_levels_response(player: PlayerLevels) -> PlayerLevelsResponse:
    overview = player.overview
    return PlayerLevelsResponse(
        player_id=player.owner_id,
        total_score=overview.total_score,
        passed_levels=sum(1 for item in overview.levels if item.is_passed),
        progress_reset_at=player.progress_reset_at,
        levels=[
            PlayerLevelResponse(
                code=item.level.code,
                position=item.level.position,
                title=item.scenario_title,
                nature_label=NATURE_LABELS[item.level.nature],
                is_enabled=item.is_enabled,
                is_open=item.is_open,
                access=player.access.get(item.level.code),
                is_passed=item.is_passed,
                best_score=item.best_score,
                attempts=item.attempts,
            )
            for item in overview.levels
        ],
    )


def to_player_summary_response(summary: PlayerSummary) -> PlayerSummaryResponse:
    return PlayerSummaryResponse(
        player_id=summary.owner_id,
        levels_played=summary.levels_played,
        attempts=summary.attempts,
        passed_levels=summary.passed_levels,
        total_score=summary.total_score,
        highest_passed_level=summary.highest_passed_level,
        highest_passed_position=summary.highest_passed_position,
        time_spent_seconds=summary.time_spent_seconds,
        last_activity_at=summary.last_activity_at,
        progress_reset_at=summary.progress_reset_at,
    )
