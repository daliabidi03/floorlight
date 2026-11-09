"""La Salle des jeux côté administration (EXT-47 à EXT-49), réservée à `game_room:manage`.

Chaque changement est vérifié côté serveur (bornes, crise réelle à durée fixe) et audité.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path

from app.api.dependencies import Clock, GameRoomAdmin
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.game_room_admin import (
    LevelAccessRequest,
    LevelSettingsRequest,
    ManagedLevelResponse,
    PlayerLevelsResponse,
    to_managed_level_response,
    to_player_levels_response,
)
from app.services.audit_outbox import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

router = APIRouter(
    prefix=f"{API_PREFIX}/admin/game-room",
    tags=["Administration — Salle des jeux"],
    dependencies=[Depends(require_permission("game_room:manage"))],
    responses=PERMISSION_RESPONSES,
)

LevelPath = Annotated[str, Path(alias="levelCode", max_length=40)]
PlayerPath = Annotated[UUID, Path(alias="playerId")]


def _author(user: CurrentUser, clock: Clock) -> Author:
    return Author(user, current_correlation_id(), clock())


@router.get(
    "/levels",
    operation_id="listManagedGameLevels",
    summary="Chaque niveau, ses réglages, ceux de son scénario, ses joueurs et ses réussites",
    response_model=list[ManagedLevelResponse],
)
def list_managed_levels(administration: GameRoomAdmin) -> list[ManagedLevelResponse]:
    return [to_managed_level_response(level) for level in administration.levels()]


@router.put(
    "/levels/{levelCode}",
    operation_id="updateGameLevel",
    summary="Régler un niveau : activé ou non, capital, durée, perte autorisée (audité)",
    response_model=ManagedLevelResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def update_level(
    level_code: LevelPath,
    request: LevelSettingsRequest,
    user: CurrentUser,
    clock: Clock,
    administration: GameRoomAdmin,
) -> ManagedLevelResponse:
    managed = administration.update_level(level_code, request.to_settings(), _author(user, clock))
    return to_managed_level_response(managed)


@router.get(
    "/players/{playerId}",
    operation_id="getGamePlayerLevels",
    summary="Les niveaux d'un joueur, tels qu'il les voit, et les choix faits pour lui",
    response_model=PlayerLevelsResponse,
    responses=VALIDATION_RESPONSES,
)
def get_player_levels(player_id: PlayerPath, administration: GameRoomAdmin) -> PlayerLevelsResponse:
    return to_player_levels_response(administration.player(player_id))


@router.put(
    "/players/{playerId}/levels/{levelCode}/access",
    operation_id="setGameLevelAccess",
    summary="Ouvrir ou fermer un niveau pour un joueur, ou le rendre à l'ordre des réussites",
    response_model=PlayerLevelsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def set_level_access(
    player_id: PlayerPath,
    level_code: LevelPath,
    request: LevelAccessRequest,
    user: CurrentUser,
    clock: Clock,
    administration: GameRoomAdmin,
) -> PlayerLevelsResponse:
    player = administration.set_access(player_id, level_code, request.is_open, _author(user, clock))
    return to_player_levels_response(player)


@router.post(
    "/players/{playerId}/progress-resets",
    operation_id="resetGameProgress",
    summary="Remettre la progression d'un joueur à zéro (ses parties restent, sans compter)",
    response_model=PlayerLevelsResponse,
    responses=VALIDATION_RESPONSES,
)
def reset_progress(
    player_id: PlayerPath, user: CurrentUser, clock: Clock, administration: GameRoomAdmin
) -> PlayerLevelsResponse:
    return to_player_levels_response(administration.reset_progress(player_id, _author(user, clock)))
