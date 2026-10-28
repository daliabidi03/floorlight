"""Message publié pour une cotation : relu à l'identique, daté de publication et de place."""

from datetime import UTC, datetime
from decimal import Decimal

from app.domain.quote import DataSource, Quote, SessionStatistics, quote_from_message

PUBLISHED_AT = datetime(2026, 10, 27, 14, 0, 1, tzinfo=UTC)
SESSION = SessionStatistics(
    previous_close=Decimal("92.70"),
    open=Decimal("92.10"),
    high=Decimal("92.95"),
    low=Decimal("90.81"),
    volume=1_000_000,
)


def test_a_simulated_price_is_quoted_when_it_is_published() -> None:
    quote = Quote("KO", Decimal("91.18"), SESSION, 3, PUBLISHED_AT, DataSource.SIMULATED)

    message = quote.to_message()

    assert message["generatedAt"] == message["quotedAt"] == "2026-10-27T14:00:01Z"
    assert quote_from_message(message) == quote


def test_a_delayed_price_keeps_the_time_of_its_market() -> None:
    quoted_at = datetime(2026, 10, 27, 13, 45, tzinfo=UTC)
    quote = Quote(
        "KO", Decimal("91.18"), SESSION, 3, PUBLISHED_AT, DataSource.REAL_DELAYED, quoted_at
    )

    message = quote.to_message()

    assert (message["generatedAt"], message["quotedAt"]) == (
        "2026-10-27T14:00:01Z",
        "2026-10-27T13:45:00Z",
    )
    assert quote_from_message(message) == quote


def test_a_message_published_before_quoted_at_existed_is_still_read() -> None:
    message = Quote("KO", Decimal("91.18"), SESSION, 3, PUBLISHED_AT, DataSource.SIMULATED)
    old_message = {key: value for key, value in message.to_message().items() if key != "quotedAt"}

    assert quote_from_message(old_message).market_time == PUBLISHED_AT
