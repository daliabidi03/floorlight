"""« Pourquoi ce prix bouge ? » : la fenêtre, la distance, la phrase (EXT-10)."""

from datetime import UTC, date, datetime

from app.domain.price_move import context_sentence, day_distance, window_of

DAY = date(2026, 10, 27)
LATER = datetime(2026, 10, 1, tzinfo=UTC)
EARLIER = datetime(2026, 11, 1, tzinfo=UTC)


def test_the_window_goes_from_the_day_before_to_the_day_after() -> None:
    assert window_of(DAY) == (date(2026, 10, 26), date(2026, 10, 28))


def test_the_distance_counts_in_days() -> None:
    assert day_distance(datetime(2026, 10, 26, 23, 0, tzinfo=UTC), DAY) == -1
    assert day_distance(datetime(2026, 10, 27, 0, 1, tzinfo=UTC), DAY) == 0
    assert day_distance(date(2026, 10, 28), DAY) == 1


def test_the_sentence_counts_what_was_found() -> None:
    assert context_sentence(3, 1, LATER, DAY) == (
        "Autour de cette séance : 3 actualités et 1 événement du calendrier."
    )
    assert context_sentence(1, 0, LATER, DAY) == "Autour de cette séance : 1 actualité."


def test_nothing_found_is_said_and_no_cause_is_invented() -> None:
    assert context_sentence(0, 0, LATER, DAY) == (
        "Aucune explication trouvée dans les actualités et le calendrier de cette fenêtre."
    )


def test_a_session_older_than_the_news_kept_is_not_a_quiet_session() -> None:
    assert "ne remontent pas" in context_sentence(0, 0, EARLIER, DAY)
    assert "ne remontent pas" in context_sentence(0, 0, None, DAY)
