"""Le volume d'une séance relevé par lectures (AUD-03, F-MKT-11) : exemples calculés à la main."""

from app.domain.session_volume import known_session_volume, traded_since


def test_the_first_reading_of_a_session_counts_all_its_published_volume() -> None:
    assert traded_since(None, 1_000) == 1_000


def test_a_later_reading_counts_what_was_traded_since() -> None:
    assert traded_since(1_000, 1_500) == 500


def test_a_reading_without_volume_keeps_the_last_known_one() -> None:
    assert known_session_volume(1_000, 0) == 1_000
    assert traded_since(1_000, known_session_volume(1_000, 0)) == 0


def test_the_session_volume_never_goes_down() -> None:
    assert known_session_volume(1_500, 1_200) == 1_500
