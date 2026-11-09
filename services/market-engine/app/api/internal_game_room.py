"""La Salle des jeux pour core-api : le classement de l'Arène (EXT-40) et le résumé de chaque
joueur pour le suivi de l'administration (EXT-48)."""

from fastapi import APIRouter

from app.api.dependencies import GameRoom, GameRoomAdmin
from app.schemas.game_room import GameLeaderboardLineResponse
from app.schemas.game_room_admin import PlayerSummaryResponse, to_player_summary_response

router = APIRouter(tags=["Interne"], prefix="/game-room")


@router.get(
    "/leaderboard",
    operation_id="readGameLeaderboard",
    summary="Score cumulé de chaque joueur : le meilleur score de chaque niveau réussi",
    response_model=list[GameLeaderboardLineResponse],
)
def read_game_leaderboard(game_room: GameRoom) -> list[GameLeaderboardLineResponse]:
    return [
        GameLeaderboardLineResponse(
            owner_id=line.owner_id, score=line.score, passed_levels=line.passed_levels
        )
        for line in game_room.leaderboard()
    ]


@router.get(
    "/players",
    operation_id="readGamePlayers",
    summary="Résumé de chaque joueur depuis sa remise à zéro, parties de test exclues",
    response_model=list[PlayerSummaryResponse],
)
def read_game_players(administration: GameRoomAdmin) -> list[PlayerSummaryResponse]:
    return [to_player_summary_response(summary) for summary in administration.players()]
