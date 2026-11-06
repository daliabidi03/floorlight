"""D'où vient le changement de risque d'une proposition (F-AI-20, XAI-INT-03)."""

import numpy as np
import pytest

from app.domain.portfolio_optimisation import portfolio_volatility, risk_shares
from app.domain.portfolio_recommendation import (
    ProposedLine,
    risk_change_of,
    risk_change_sentence,
)

# Deux lignes sans lien : volatilités de 20 % et de 30 %
COVARIANCE = np.array([[0.04, 0.0], [0.0, 0.09]])
CURRENT = np.array([0.5, 0.5])
TARGET = np.array([0.6, 0.4])


def changes() -> dict[str, float]:
    before = portfolio_volatility(CURRENT, COVARIANCE)
    after = portfolio_volatility(TARGET, COVARIANCE)
    current_shares = risk_shares(CURRENT, COVARIANCE)
    target_shares = risk_shares(TARGET, COVARIANCE)
    return {
        symbol: risk_change_of(
            ProposedLine(symbol, 0.5, 0.5, current_shares[row], target_shares[row], None, ""),
            before,
            after,
        )
        for row, symbol in enumerate(("KO", "AIR"))
    }


def test_a_hand_example_of_the_euler_decomposition() -> None:
    # Avant : variance 0,0325, volatilité 18,03 % ; risque par ligne 5,55 et 12,48 points
    # Après : variance 0,0288, volatilité 16,97 % ; chaque ligne porte 8,49 points
    result = changes()

    assert result["KO"] == pytest.approx(0.08485 - 0.05547, abs=1e-5)
    assert result["AIR"] == pytest.approx(0.08485 - 0.12481, abs=1e-5)


def test_the_lines_add_up_to_the_whole_change_of_volatility() -> None:
    expected = portfolio_volatility(TARGET, COVARIANCE) - portfolio_volatility(CURRENT, COVARIANCE)

    assert sum(changes().values()) == pytest.approx(expected)


def test_a_stored_line_reads_like_a_computed_one() -> None:
    line = {"target_risk_share": 0.5, "current_risk_share": 0.25}

    assert risk_change_of(line, 0.2, 0.1) == pytest.approx(0.0)


def test_the_sentence_names_who_lowers_the_risk_and_who_pulls_against() -> None:
    assert risk_change_sentence(changes()) == (
        "Le risque baisse de 1,1 point, surtout grâce à AIR ; KO l'augmente de 2,9 points."
    )


def test_a_rising_risk_says_who_causes_it() -> None:
    assert risk_change_sentence({"KO": 0.03, "AIR": -0.01}) == (
        "Le risque monte de 2,0 points, surtout à cause de KO ; AIR le freine de 1,0 point."
    )


def test_a_change_too_small_to_read_is_said_plainly() -> None:
    assert risk_change_sentence({"KO": 0.0002, "AIR": 0.0001}) == (
        "Le risque du portefeuille ne change presque pas."
    )
