"""Routes du test de niveau de la Salle des jeux (EXT-249), ouvertes à qui joue."""

from fastapi import APIRouter, Depends, status

from app.api.dependencies import Placement
from app.api.game_room import PLAY_PERMISSION
from app.api.problems import VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.schemas.placement import (
    PlacementCorrectionResponse,
    PlacementTestResponse,
    SubmitPlacementRequest,
    to_placement_correction_response,
    to_placement_test_response,
)
from app.services.errors import RuleViolationError
from floorlight_auth import PERMISSION_RESPONSES, CurrentUser, require_permission

router = APIRouter(
    prefix=f"{API_PREFIX}/game-room/placement",
    tags=["Salle des jeux"],
    dependencies=[Depends(require_permission(PLAY_PERMISSION))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "",
    operation_id="getPlacementTest",
    summary="Le test de niveau : ses questions, mon départ actuel, et quand le repasser",
    response_model=PlacementTestResponse,
)
def get_placement_test(user: CurrentUser, placement: Placement) -> PlacementTestResponse:
    return to_placement_test_response(placement.test(user.user_id))


@router.post(
    "",
    operation_id="submitPlacementTest",
    summary="Envoyer mes réponses : la correction, et le niveau où commencer",
    status_code=status.HTTP_201_CREATED,
    response_model=PlacementCorrectionResponse,
    responses=VALIDATION_RESPONSES,
)
def submit_placement_test(
    request: SubmitPlacementRequest, user: CurrentUser, placement: Placement
) -> PlacementCorrectionResponse:
    answers = {answer.question_code: answer.choice for answer in request.answers}
    if len(answers) != len(request.answers):
        raise RuleViolationError("PLACEMENT_ANSWERS", "Une question a reçu deux réponses.")
    return to_placement_correction_response(placement.submit(user.user_id, answers))
