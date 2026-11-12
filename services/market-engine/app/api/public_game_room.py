"""Route publique de la Salle des jeux (ADR-063 D4) : le nombre de ses niveaux, pour l'accueil.

Lecture seule, sans donnée de joueur, mise en cache : un visiteur sait combien de niveaux
l'attendent avant de s'inscrire ; la Salle des jeux elle-même reste réservée (`academy:learn`).
"""

from fastapi import APIRouter

from app.api.dependencies import GameRoom, PublicResponses
from app.api.public_cache import REFERENCE_MAX_AGE_SECONDS, cached_publicly
from app.core.config import API_PREFIX
from app.schemas.public_game_room import (
    PublicGameRoomFiguresResponse,
    to_public_game_room_figures,
)

router = APIRouter(prefix=f"{API_PREFIX}/public/game-room", tags=["Public"])


@router.get(
    "/figures",
    operation_id="getPublicGameRoomFigures",
    summary="Niveaux de la Salle des jeux ouverts aux joueurs, par chapitre et par nature",
    response_model=PublicGameRoomFiguresResponse,
    dependencies=[cached_publicly(REFERENCE_MAX_AGE_SECONDS)],
)
def get_public_game_room_figures(
    game_room: GameRoom, responses: PublicResponses
) -> PublicGameRoomFiguresResponse:
    return responses.get_or_compute(
        "game-room-figures",
        REFERENCE_MAX_AGE_SECONDS,
        lambda: to_public_game_room_figures(game_room.public_counts()),
    )
