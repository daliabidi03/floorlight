"""Le test de niveau (EXT-249, F-GAM-09), sur des exemples comptés à la main."""

from datetime import UTC, datetime, timedelta
from uuid import UUID

from app.domain.game_room import Level, Nature, unlocked_levels
from app.domain.placement import (
    CHOICES_PER_QUESTION,
    QUESTIONS_PER_BLOCK,
    BlockResult,
    draw_questions,
    grade,
    next_attempt_at,
    start_chapter_of,
    start_level_of,
)
from app.domain.placement_questions import PLACEMENT_QUESTIONS

OWNER = UUID("00000000-0000-0000-0000-000000000249")
OTHER = UUID("00000000-0000-0000-0000-000000000250")
LEVELS = [
    Level("a", 1, 1, "s", Nature.FICTIVE, 0.15),
    Level("b", 1, 2, "s", Nature.FICTIVE, 0.15),
    Level("c", 2, 3, "s", Nature.FICTIVE, 0.15),
    Level("d", 2, 4, "s", Nature.FICTIVE, 0.15),
    Level("e", 3, 5, "s", Nature.FICTIVE, 0.15),
]


def blocks(*correct: int) -> list[BlockResult]:
    return [BlockResult(index, count, 4) for index, count in enumerate(correct, start=1)]


def test_the_start_follows_the_last_block_validated_without_a_gap() -> None:
    assert start_chapter_of(blocks(0, 0, 0, 0)) == 1
    assert start_chapter_of(blocks(3, 0, 0, 0)) == 2
    # Le bloc 3 est manqué : le bloc 4, réussi, ne compte pas
    assert start_chapter_of(blocks(4, 3, 2, 4)) == 3
    assert start_chapter_of(blocks(2, 4, 4, 4)) == 1
    assert start_chapter_of(blocks(4, 4, 4, 3)) == 5


def test_every_question_has_one_answer_among_four_different_choices() -> None:
    codes = [question.code for question in PLACEMENT_QUESTIONS]
    assert len(codes) == len(set(codes))
    for question in PLACEMENT_QUESTIONS:
        assert len(set(question.choices)) == CHOICES_PER_QUESTION, question.code
        assert 0 <= question.answer_index < CHOICES_PER_QUESTION
        assert question.explanation
    # Répondre toujours au même rang ne valide jamais tous les blocs
    for rank in range(CHOICES_PER_QUESTION):
        same = {question.code: rank for question in PLACEMENT_QUESTIONS}
        drawn = draw_questions(PLACEMENT_QUESTIONS, OWNER, 1)
        assert start_chapter_of(grade(drawn, same)) == 1


def test_the_draw_is_stable_for_one_attempt_and_changes_with_the_next() -> None:
    first = draw_questions(PLACEMENT_QUESTIONS, OWNER, 1)

    assert first == draw_questions(PLACEMENT_QUESTIONS, OWNER, 1)
    assert [question.chapter for question in first] == [
        chapter for chapter in (1, 2, 3, 4) for _ in range(QUESTIONS_PER_BLOCK)
    ]
    assert first != draw_questions(PLACEMENT_QUESTIONS, OWNER, 2)
    assert first != draw_questions(PLACEMENT_QUESTIONS, OTHER, 1)


def test_an_unknown_answer_is_not_a_good_one() -> None:
    drawn = draw_questions(PLACEMENT_QUESTIONS, OWNER, 1)
    answers: dict[str, int | None] = {question.code: question.answer_index for question in drawn}
    answers[drawn[0].code] = None

    assert [block.correct for block in grade(drawn, answers)] == [3, 4, 4, 4]


def test_the_start_level_is_the_first_of_its_chapter_or_the_next_one_offered() -> None:
    start = start_level_of(LEVELS, 2)
    assert start is not None and start.code == "c"
    # Le chapitre 2 est fermé : on commence au suivant
    later = start_level_of([LEVELS[0], LEVELS[4]], 2)
    assert later is not None and later.code == "e"
    # Plus rien après : le dernier niveau offert
    last = start_level_of(LEVELS, 5)
    assert last is not None and last.code == "e"
    assert start_level_of([], 1) is None


def test_the_start_opens_everything_up_to_it_and_never_closes_a_level() -> None:
    assert unlocked_levels(LEVELS, set(), 3) == {"a", "b", "c"}
    # Un joueur déjà plus loin garde ce que ses réussites ont ouvert
    assert unlocked_levels(LEVELS, {"a", "b", "c", "d"}, 1) == {"a", "b", "c", "d", "e"}


def test_the_test_can_be_taken_again_a_day_later() -> None:
    taken = datetime(2026, 12, 24, 10, tzinfo=UTC)
    assert next_attempt_at(None, taken) is None
    assert next_attempt_at(taken, taken + timedelta(hours=23)) == taken + timedelta(days=1)
    assert next_attempt_at(taken, taken + timedelta(days=1)) is None
