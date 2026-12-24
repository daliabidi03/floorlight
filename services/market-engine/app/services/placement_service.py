"""Le test de niveau de la Salle des jeux (EXT-249, ADR-118) : tirer les questions, corriger, et
garder le meilleur départ du joueur. Il n'écrit ni partie ni score."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from app.domain.placement import (
    BlockResult,
    PlacementQuestion,
    draw_questions,
    grade,
    next_attempt_at,
    start_chapter_of,
)
from app.domain.placement_questions import PLACEMENT_QUESTIONS
from app.services.errors import ConflictError, RuleViolationError
from app.services.game_room_service import GamePlacement, GameRoomService
from app.services.placement_repository import PlacementRepository


@dataclass(frozen=True, slots=True)
class PlacementTest:
    # Aucune question tant que le délai court
    questions: list[PlacementQuestion]
    placement: GamePlacement | None
    next_attempt_at: datetime | None


@dataclass(frozen=True, slots=True)
class PlacementBlock:
    result: BlockResult
    title: str


@dataclass(frozen=True, slots=True)
class PlacementCorrection:
    blocks: list[PlacementBlock]
    questions: list[PlacementQuestion]
    answers: Mapping[str, int | None]
    # Le départ de cet essai ; celui qui compte (`placement`) est le meilleur de tous
    attempt_chapter: int
    placement: GamePlacement | None
    next_attempt_at: datetime | None


class PlacementService:
    def __init__(
        self,
        repository: PlacementRepository,
        game_room: GameRoomService,
        clock: Callable[[], datetime],
    ) -> None:
        self.repository = repository
        self.game_room = game_room
        self.clock = clock

    def test(self, owner_id: UUID) -> PlacementTest:
        history = self.repository.history_of(owner_id)
        waiting = next_attempt_at(history.last_taken_at, self.clock())
        return PlacementTest(
            questions=(
                draw_questions(PLACEMENT_QUESTIONS, owner_id, history.attempts + 1)
                if waiting is None
                else []
            ),
            placement=self.game_room.overview(owner_id).placement,
            next_attempt_at=waiting,
        )

    def submit(self, owner_id: UUID, answers: Mapping[str, int | None]) -> PlacementCorrection:
        now = self.clock()
        history = self.repository.history_of(owner_id)
        if next_attempt_at(history.last_taken_at, now) is not None:
            raise RuleViolationError(
                "PLACEMENT_TOO_SOON", "Vous pourrez repasser le test 24 heures après le précédent."
            )
        if self.game_room.public_counts().levels == 0:
            raise RuleViolationError(
                "PLACEMENT_WITHOUT_LEVEL", "Aucun niveau n'est ouvert pour l'instant."
            )
        attempt = history.attempts + 1
        questions = draw_questions(PLACEMENT_QUESTIONS, owner_id, attempt)
        _check_answers(questions, answers)
        blocks = grade(questions, answers)
        start_chapter = start_chapter_of(blocks)
        correct = sum(block.correct for block in blocks)
        if not self.repository.insert(owner_id, attempt, start_chapter, correct, answers, now):
            raise ConflictError("PLACEMENT_ALREADY_TAKEN", "Ce test vient déjà d'être envoyé.")
        overview = self.game_room.overview(owner_id)
        titles = {chapter.number: chapter.title for chapter in overview.chapters}
        return PlacementCorrection(
            blocks=[PlacementBlock(block, titles.get(block.chapter, "")) for block in blocks],
            questions=questions,
            answers=answers,
            attempt_chapter=start_chapter,
            placement=overview.placement,
            next_attempt_at=next_attempt_at(now, now),
        )


def _check_answers(questions: list[PlacementQuestion], answers: Mapping[str, int | None]) -> None:
    expected = {question.code: question for question in questions}
    if set(answers) != set(expected):
        raise RuleViolationError(
            "PLACEMENT_ANSWERS",
            "Ces réponses ne sont pas celles de votre test : rechargez la page.",
        )
    for code, choice in answers.items():
        if choice is not None and not 0 <= choice < len(expected[code].choices):
            raise RuleViolationError("PLACEMENT_ANSWERS", "Un des choix envoyés n'existe pas.")
