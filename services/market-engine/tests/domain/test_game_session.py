"""Durée choisie et briefing d'une partie (EXT-152, EXT-153), calculés à la main."""

from datetime import date

import pytest

from app.domain.game_session import briefing_of, seconds_per_session, sessions_for, with_duration
from app.domain.scenarios.definition import HistoricalReplay, Scenario
from tests.domain.scenarios.test_scenarios import scenario


def _fictional() -> Scenario:
    # Deux phases de 5 séances : 10 séances, le minimum d'une partie
    return scenario()


def test_a_longer_game_has_more_sessions_in_the_same_phases() -> None:
    fictional = _fictional()

    assert sessions_for(fictional, 15) == 10
    # 10 x 30 / 15 = 20 séances, 10 par phase ; 25 minutes : 10 x 25 / 15 = 16,7 → 17
    longer = with_duration(fictional, 30)
    assert [phase.sessions for phase in longer.phases] == [10, 10]
    assert sessions_for(fictional, 25) == 17


def test_the_clock_finishes_in_the_chosen_time() -> None:
    # 40 séances en 30 minutes : une toutes les 45 secondes
    assert seconds_per_session(40, 30) == 45.0
    assert seconds_per_session(20, 15) == 45.0


def test_a_real_crisis_keeps_its_real_sessions() -> None:
    real = scenario(
        history=HistoricalReplay(
            first_day=date(2008, 9, 1), last_day=date(2008, 9, 12), symbols={"A": "SPX", "B": "TLT"}
        )
    )

    assert with_duration(real, 30) is real
    assert sessions_for(real, 30) == 10


def test_only_four_durations() -> None:
    with pytest.raises(ValueError, match="15, 20, 25 ou 30"):
        with_duration(_fictional(), 45)


def test_the_briefing_says_context_objective_rules_and_loss_without_the_outcome() -> None:
    fictional = _fictional()
    briefing = briefing_of(fictional, 0.25)

    assert briefing.context == fictional.context
    assert briefing.objective
    assert briefing.allowed_loss == 0.25
    assert any("25" in rule and "perte" in rule for rule in briefing.rules)
    assert briefing.watch[0].startswith("Les actifs : ")
    # Rien de ce qui va arriver : ni la leçon ni les titres des phases
    assert fictional.lesson not in " ".join(briefing.rules + briefing.watch)
    assert briefing.sessions == 10
