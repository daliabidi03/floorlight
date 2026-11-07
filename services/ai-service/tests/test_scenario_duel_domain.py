"""Le classement et le débriefing du duel (EXT-02, F-EXT-09)."""

from app.domain.scenario_duel import agent_sentence, duel_sentence, ranking


def test_the_best_return_comes_first() -> None:
    standings = ranking(
        [("Vous", 95_000, -0.05), ("Agent", 110_000, 0.10), ("Passif", 80_000, -0.20)]
    )

    assert [item.name for item in standings] == ["Agent", "Vous", "Passif"]
    assert [item.rank for item in standings] == [1, 2, 3]


def test_two_returns_within_a_tenth_of_a_point_share_their_rank() -> None:
    standings = ranking(
        [("Vous", 100_000, 0.0500), ("Agent", 100_000, 0.0495), ("Passif", 90_000, -0.10)]
    )

    assert [item.rank for item in standings] == [1, 1, 3]


def test_the_winner_is_named_with_the_gap_in_points() -> None:
    assert duel_sentence(0.10, 0.07, "L'agent") == "Vous battez L'agent de 3,0 points."
    assert duel_sentence(-0.12, 0.03, "L'agent") == "L'agent vous bat de 15,0 points."


def test_a_tie_is_said() -> None:
    assert duel_sentence(0.1, 0.1004, "L'agent").startswith("Égalité")


def test_what_the_agent_did_is_told_without_judging_it() -> None:
    assert agent_sentence(3, 0.4, "L'agent") == (
        "L'agent a changé de position 3 fois et a été investi sur 40 % des séances."
    )
    assert "une fois" in agent_sentence(1, 1.0, "L'agent")
    assert "jamais acheté" in agent_sentence(0, 0.0, "L'agent")
