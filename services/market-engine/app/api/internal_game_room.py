"""Le classement de la Salle des jeux, demandé par core-api pour l'Arène (EXT-40)."""

from fastapi import APIRouter

from app.api.dependencies import GameRoom
from app.schemas.game_room import GameLeaderboardLineResponse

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
