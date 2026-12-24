"""Le test de niveau de la Salle des jeux (EXT-249, F-GAM-09) : où commencer, sans repartir du
premier niveau.

Quatre blocs de questions, un par chapitre du 1 au 4, dans l'ordre. Un bloc est validé avec 3 bonnes
réponses sur 4. Le joueur commence au chapitre qui suit son dernier bloc validé sans interruption :
un bloc manqué arrête le compte, même si un bloc plus difficile est réussi ensuite.
Exemple : 4, 3, 2 et 4 bonnes réponses → les blocs 1 et 2 sont validés, départ au chapitre 3.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, timedelta
from hashlib import sha256
from uuid import UUID

from app.domain.game_room import Level

QUESTIONS_PER_BLOCK = 4
REQUIRED_PER_BLOCK = 3
CHOICES_PER_QUESTION = 4
FIRST_CHAPTER = 1
# Repasser le test le lendemain : le temps de revoir ce qui a manqué, avec d'autres questions
RETAKE_DELAY = timedelta(days=1)


@dataclass(frozen=True, slots=True)
class PlacementQuestion:
    code: str
    # Le chapitre dont cette question vérifie les notions
    chapter: int
    prompt: str
    choices: tuple[str, ...]
    answer_index: int
    explanation: str


@dataclass(frozen=True, slots=True)
class BlockResult:
    chapter: int
    correct: int
    total: int

    @property
    def is_validated(self) -> bool:
        return self.correct >= REQUIRED_PER_BLOCK


def draw_questions(
    questions: Sequence[PlacementQuestion], owner_id: UUID, attempt: int
) -> list[PlacementQuestion]:
    """Quatre questions par bloc. Le tirage dépend du joueur et du numéro de l'essai : relu, il ne
    change pas ; à l'essai suivant, il change. Les questions gardent leur ordre."""
    drawn: list[PlacementQuestion] = []
    for chapter in sorted({question.chapter for question in questions}):
        block = [question for question in questions if question.chapter == chapter]
        kept = sorted(block, key=lambda item: _rank(owner_id, attempt, item.code))
        codes = {question.code for question in kept[:QUESTIONS_PER_BLOCK]}
        drawn.extend(question for question in block if question.code in codes)
    return drawn


def grade(
    questions: Sequence[PlacementQuestion], answers: Mapping[str, int | None]
) -> list[BlockResult]:
    """Les bonnes réponses de chaque bloc ; « Je ne sais pas » (aucun choix) n'en est pas une."""
    return [
        BlockResult(
            chapter=chapter,
            correct=sum(
                1
                for question in questions
                if question.chapter == chapter
                and answers.get(question.code) == question.answer_index
            ),
            total=sum(1 for question in questions if question.chapter == chapter),
        )
        for chapter in sorted({question.chapter for question in questions})
    ]


def start_chapter_of(blocks: Sequence[BlockResult]) -> int:
    """F-GAM-09 : le chapitre qui suit le dernier bloc validé sans interruption."""
    chapter = FIRST_CHAPTER
    for block in sorted(blocks, key=lambda item: item.chapter):
        if not block.is_validated:
            break
        chapter = block.chapter + 1
    return chapter


def start_level_of(levels: Sequence[Level], start_chapter: int) -> Level | None:
    """Le premier niveau à partir de ce chapitre ; s'il n'en reste pas, le dernier de tous."""
    ordered = sorted(levels, key=lambda level: level.position)
    after = [level for level in ordered if level.chapter >= start_chapter]
    if after:
        return after[0]
    return ordered[-1] if ordered else None


def next_attempt_at(last_taken_at: datetime | None, now: datetime) -> datetime | None:
    """Quand repasser le test ; aucune date s'il peut se passer tout de suite."""
    if last_taken_at is None:
        return None
    opens_at = last_taken_at + RETAKE_DELAY
    return opens_at if opens_at > now else None


def _rank(owner_id: UUID, attempt: int, code: str) -> str:
    return sha256(f"{owner_id}:{attempt}:{code}".encode()).hexdigest()
