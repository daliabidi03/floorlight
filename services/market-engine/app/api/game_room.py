"""Routes de la Salle des jeux (EXT-37 à EXT-41), ouvertes à qui joue (`game_room:play`, EXT-123).

Une partie se joue ensuite par les routes des parties de scénario (ordres, séances) ; ces routes-ci
disent les niveaux, en ouvrent un, et jugent la partie quand sa dernière séance est jouée.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Query, Response, status

from app.api.dependencies import Clock, GameRoom
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.game_room import (
    GameRoomResponse,
    GameRunResponse,
    GameToolsResponse,
    StartGameRunRequest,
    to_game_room_response,
    to_game_run_response,
    to_game_tools_response,
)
from app.services.audit_outbox import Author
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission
from floorlight_observability import current_correlation_id

PLAY_PERMISSION = "game_room:play"

router = APIRouter(
    prefix=f"{API_PREFIX}/game-room",
    tags=["Salle des jeux"],
    # Jouer est réservé à l'apprenant et à l'administration (ADR-086) : le formateur et l'analyste
    # apprennent dans l'Académie, ils ne jouent pas les niveaux
    dependencies=[Depends(require_permission(PLAY_PERMISSION))],
    responses=PERMISSION_RESPONSES,
)

# Un administrateur qui teste (EXT-47) : tous les niveaux ouverts, ses parties jamais classées
TESTER_PERMISSION = "game_room:manage"
LevelPath = Annotated[str, Path(alias="levelCode", max_length=40)]
RunPath = Annotated[UUID, Path(alias="runId")]
AssetQuery = Annotated[str, Query(min_length=1, max_length=20, examples=["LUMEN"])]


@router.get(
    "",
    operation_id="getGameRoom",
    summary="Les chapitres et les niveaux, ce qui est ouvert, réussi, et mon score cumulé",
    response_model=GameRoomResponse,
)
def get_game_room(user: CurrentUser, game_room: GameRoom) -> GameRoomResponse:
    return to_game_room_response(
        game_room.overview(user.user_id, user.has_permission(TESTER_PERMISSION))
    )


@router.post(
    "/levels/{levelCode}/runs",
    operation_id="startGameRun",
    summary="Jouer un niveau ouvert : une partie de son scénario commence",
    status_code=status.HTTP_201_CREATED,
    response_model=GameRunResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def start_game_run(
    level_code: LevelPath,
    user: CurrentUser,
    game_room: GameRoom,
    response: Response,
    request: StartGameRunRequest | None = None,
) -> GameRunResponse:
    view = game_room.start(
        user.user_id,
        level_code,
        user.has_permission(TESTER_PERMISSION),
        None if request is None else request.duration_minutes,
    )
    response.headers["Location"] = f"{API_PREFIX}/game-room/runs/{view.run.id}"
    return to_game_run_response(view)


@router.get(
    "/runs/{runId}",
    operation_id="getGameRun",
    summary="Une partie de niveau ; jugée, avec son rapport, quand la dernière séance est jouée",
    response_model=GameRunResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_game_run(
    run_id: RunPath, user: CurrentUser, game_room: GameRoom, clock: Clock
) -> GameRunResponse:
    author = Author(user, current_correlation_id(), clock())
    return to_game_run_response(game_room.run(user.user_id, run_id, author))


@router.get(
    "/runs/{runId}/tools",
    operation_id="getGameTools",
    summary="Les outils du joueur sur un actif : modèles, stratégies et agent (séances jouées)",
    response_model=GameToolsResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_game_tools(
    run_id: RunPath, asset: AssetQuery, user: CurrentUser, game_room: GameRoom
) -> GameToolsResponse:
    return to_game_tools_response(game_room.tools(user.user_id, run_id, asset))
