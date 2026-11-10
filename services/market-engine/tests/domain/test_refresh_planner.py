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
    symbol: str,
    *,
    watched: bool = False,
    is_open: bool = True,
    ago: timedelta | None = None,
    waiting: bool = False,
) -> RefreshState:
    return RefreshState(
        symbol, watched, is_open, None if ago is None else NOW - ago, needs_detail=waiting
    )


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


def test_batches_take_at_most_twenty_instruments_never_refreshed_first() -> None:
    states = [state(f"S{index:02d}", ago=timedelta(minutes=10 + index)) for index in range(25)]
    states.append(state("NEW"))
    states.append(state("CLOSED", is_open=False, ago=timedelta(minutes=30)))

    batch = [item.symbol for item in next_batch(states, NOW)]

    assert len(batch) == BATCH_SIZE
    # Jamais relevé d'abord, puis du plus ancien relevé au plus récent
    assert batch[:3] == ["NEW", "S24", "S23"]
    # Place fermée relevée il y a 30 minutes : pas encore due (une fois par heure)
    assert "CLOSED" not in batch


def test_watched_instruments_also_ride_in_batches_at_the_batch_rhythm() -> None:
    # Le défaut du 10/11/2026 : 680 instruments regardés, exclus des paquets, n'avaient leur
    # question détaillée que toutes les 45 minutes ; Coca-Cola gardait la clôture de la veille
    held = [state(f"W{index:03d}", watched=True, ago=timedelta(minutes=10)) for index in range(680)]
    just_seen = state("KO", watched=True, ago=timedelta(minutes=2))

    batch = next_batch([*held, just_seen], NOW)

    assert len(batch) == BATCH_SIZE
    assert all(item.is_watched for item in batch)
    # Relevé il y a 2 minutes : sa question détaillée est due (60 s), pas encore son paquet (3 min)
    assert just_seen not in batch
    assert next_detailed([just_seen], NOW) == just_seen


def test_an_instrument_waiting_for_a_detail_gets_it_before_the_watched_and_stays_in_batches() -> (
    None
):
    # EXT-59 : KVUE, omis par la question groupée et sans vrai cours récent, attend sa question.
    # Après les regardés, il ne l'avait jamais : 680 regardés étaient toujours dus (10/11/2026)
    waiting = state("KVUE", waiting=True, ago=timedelta(seconds=10))
    watched = state("KO", watched=True, ago=timedelta(seconds=90))

    assert next_detailed([waiting, watched], NOW) == waiting
    assert next_detailed([watched], NOW) == watched
    # Il reste dans les paquets, à son rythme habituel
    due = state("KVUE", waiting=True, ago=timedelta(minutes=5))
    assert next_batch([due], NOW) == [due]
