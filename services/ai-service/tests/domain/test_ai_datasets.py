"""L'état d'un jeu de données (ADM-04, ADR-028 D14)."""

from datetime import UTC, datetime

from app.domain.ai_datasets import (
    DEFINITIONS,
    DatasetCode,
    DatasetFacts,
    DatasetSetting,
    DatasetState,
    definition_of,
    state_of,
)

AT = datetime(2026, 11, 6, tzinfo=UTC)


def facts(notes: list[str] | None = None, is_available: bool = True) -> DatasetFacts:
    return DatasetFacts([], 10, None, None, None, None, notes or [], is_available)


def test_a_dataset_without_a_note_is_ready() -> None:
    assert state_of(facts(), None) == DatasetState.READY


def test_a_note_asks_to_check_the_dataset() -> None:
    assert state_of(facts(["Relecture à faire"]), None) == DatasetState.TO_CHECK


def test_an_unreadable_dataset_says_so_before_any_note() -> None:
    assert state_of(facts(["note"], is_available=False), None) == DatasetState.UNAVAILABLE


def test_the_decision_of_the_administrator_comes_first() -> None:
    excluded = DatasetSetting(is_used=False, reason="Titres douteux", updated_at=AT)

    assert state_of(facts(is_available=False), excluded) == DatasetState.EXCLUDED


def test_a_dataset_taken_back_returns_to_its_measured_state() -> None:
    taken_back = DatasetSetting(is_used=True, reason="Titres vérifiés", updated_at=AT)

    assert state_of(facts(), taken_back) == DatasetState.READY


def test_only_the_news_sentiment_can_be_set_aside() -> None:
    assert [item.code for item in DEFINITIONS if item.can_be_excluded] == [
        DatasetCode.NEWS_SENTIMENT
    ]


def test_every_dataset_says_what_it_feeds() -> None:
    assert all(item.used_by and item.purpose and item.transformation for item in DEFINITIONS)


def test_an_unknown_code_has_no_definition() -> None:
    assert definition_of("inconnu") is None
