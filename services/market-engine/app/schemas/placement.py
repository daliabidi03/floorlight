"""Les échanges du test de niveau (EXT-249). Les réponses justes partent avec la correction."""

from datetime import datetime

from pydantic import Field

from app.domain.placement import CHOICES_PER_QUESTION, REQUIRED_PER_BLOCK
from app.schemas.catalogue import CamelModel
from app.schemas.game_room import GamePlacementResponse, to_game_placement_response
from app.services.placement_service import PlacementCorrection, PlacementTest

MAX_ANSWERS = 40


class PlacementQuestionResponse(CamelModel):
    code: str = Field(examples=["une-action"])
    prompt: str
    choices: list[str]


class PlacementTestResponse(CamelModel):
    questions: list[PlacementQuestionResponse] = Field(
        description="Les questions de cet essai ; aucune tant que le délai court"
    )
    placement: GamePlacementResponse | None = Field(description="Mon départ actuel, s'il existe")
    next_attempt_at: datetime | None = Field(
        description="Quand repasser le test ; vide s'il peut se passer maintenant"
    )


class PlacementAnswerRequest(CamelModel):
    question_code: str = Field(min_length=1, max_length=40)
    choice: int | None = Field(
        ge=0, lt=CHOICES_PER_QUESTION, description="Le rang du choix ; vide : « Je ne sais pas »"
    )


class SubmitPlacementRequest(CamelModel):
    answers: list[PlacementAnswerRequest] = Field(min_length=1, max_length=MAX_ANSWERS)


class PlacementBlockResponse(CamelModel):
    chapter: int
    title: str
    correct: int
    total: int
    required: int
    is_validated: bool


class PlacementAnswerResponse(CamelModel):
    question_code: str
    prompt: str
    choices: list[str]
    chosen_index: int | None = Field(description="Vide : « Je ne sais pas »")
    answer_index: int
    is_correct: bool
    explanation: str


class PlacementCorrectionResponse(CamelModel):
    correct_count: int
    question_count: int
    blocks: list[PlacementBlockResponse]
    answers: list[PlacementAnswerResponse]
    attempt_chapter: int = Field(description="Le chapitre de départ donné par cet essai seul")
    placement: GamePlacementResponse | None = Field(
        description="Le départ qui compte : le meilleur essai"
    )
    next_attempt_at: datetime | None


def to_placement_test_response(test: PlacementTest) -> PlacementTestResponse:
    return PlacementTestResponse(
        questions=[
            PlacementQuestionResponse(
                code=question.code, prompt=question.prompt, choices=list(question.choices)
            )
            for question in test.questions
        ],
        placement=to_game_placement_response(test.placement),
        next_attempt_at=test.next_attempt_at,
    )


def to_placement_correction_response(
    correction: PlacementCorrection,
) -> PlacementCorrectionResponse:
    return PlacementCorrectionResponse(
        correct_count=sum(block.result.correct for block in correction.blocks),
        question_count=len(correction.questions),
        blocks=[
            PlacementBlockResponse(
                chapter=block.result.chapter,
                title=block.title,
                correct=block.result.correct,
                total=block.result.total,
                required=REQUIRED_PER_BLOCK,
                is_validated=block.result.is_validated,
            )
            for block in correction.blocks
        ],
        answers=[
            PlacementAnswerResponse(
                question_code=question.code,
                prompt=question.prompt,
                choices=list(question.choices),
                chosen_index=correction.answers[question.code],
                answer_index=question.answer_index,
                is_correct=correction.answers[question.code] == question.answer_index,
                explanation=question.explanation,
            )
            for question in correction.questions
        ],
        attempt_chapter=correction.attempt_chapter,
        placement=to_game_placement_response(correction.placement),
        next_attempt_at=correction.next_attempt_at,
    )
