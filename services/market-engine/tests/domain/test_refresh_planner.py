"""Rafraîchissement par paliers (ADR-016 D10) : qui est relevé, et dans quel ordre."""

from datetime import UTC, datetime, timedelta

from app.domain.refresh_planner import (
    BATCH_SIZE,
    RefreshState,
    interval_of,
    next_batch,
    next_detailed,
    overdue_seconds,
)

NOW = datetime(2026, 10, 30, 14, 0, tzinfo=UTC)


def state(
    symbol: str, *, watched: bool = False, is_open: bool = True, ago: timedelta | None = None
) -> RefreshState:
    return RefreshState(symbol, watched, is_open, None if ago is None else NOW - ago)


def test_each_tier_has_its_interval() -> None:
    assert interval_of(state("KO", watched=True)) == timedelta(seconds=60)
    assert interval_of(state("KO")) == timedelta(minutes=3)
    assert interval_of(state("KO", is_open=False)) == timedelta(hours=1)


def test_lateness_is_measured_from_the_planned_refresh() -> None:
    # Place ouverte, relevé il y a 4 minutes : prévu à 3 minutes, en retard de 60 s
    assert overdue_seconds(state("KO", ago=timedelta(minutes=4)), NOW) == 60.0
    assert overdue_seconds(state("KO", ago=timedelta(minutes=2)), NOW) is None
    assert overdue_seconds(state("KO"), NOW) == float("inf")


def test_the_watched_instrument_most_overdue_gets_the_detailed_question() -> None:
    states = [
        state("KO", watched=True, ago=timedelta(seconds=70)),
        state("MC", watched=True, ago=timedelta(seconds=90)),
        state("AAPL", watched=True, ago=timedelta(seconds=30)),
        state("JPM", ago=timedelta(hours=2)),
    ]

    chosen = next_detailed(states, NOW)

    assert chosen is not None
    assert chosen.symbol == "MC"
    assert next_detailed([state("AAPL", watched=True, ago=timedelta(seconds=5))], NOW) is None


def test_batches_take_at_most_twenty_unwatched_instruments_never_refreshed_first() -> None:
    states = [state(f"S{index:02d}", ago=timedelta(minutes=10 + index)) for index in range(25)]
    states.append(state("NEW"))
    states.append(state("WATCHED", watched=True))
    states.append(state("CLOSED", is_open=False, ago=timedelta(minutes=30)))

    batch = [item.symbol for item in next_batch(states, NOW)]

    assert len(batch) == BATCH_SIZE
    # Jamais relevé d'abord, puis du plus ancien relevé au plus récent
    assert batch[:3] == ["NEW", "S24", "S23"]
    assert "WATCHED" not in batch
    # Place fermée relevée il y a 30 minutes : pas encore due (une fois par heure)
    assert "CLOSED" not in batch
