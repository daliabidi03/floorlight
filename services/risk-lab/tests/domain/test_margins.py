"""La marge et le ratio sinistres sur primes, calculés à la main (F-ACT-08)."""

import numpy as np
import pytest

from app.domain.margins import MarginLine, paid_claims
from app.services.margin_service import SegmentMargin, worst_first


def test_the_margin_by_hand() -> None:
    """100 de primes, 70 de sinistres attendus : marge 30, ratio 70 %."""
    line = MarginLine(exposure=10, premiums=100, expected_claims=70, observed_claims=85)

    assert line.margin == 30
    assert line.loss_ratio == pytest.approx(0.70)
    assert line.observed_ratio == pytest.approx(0.85)


def test_no_premium_gives_no_ratio() -> None:
    line = MarginLine(exposure=0, premiums=0, expected_claims=0, observed_claims=0)

    assert line.loss_ratio == 0


def test_a_deductible_applies_to_each_claim() -> None:
    """Deux sinistres pour 600 : 300 chacun ; franchise 100 : 2 x 200 = 400."""
    paid = paid_claims(np.array([600.0]), np.array([2.0]), 100.0, None)

    assert paid.tolist() == [400.0]


def test_a_limit_applies_to_each_claim() -> None:
    """Deux sinistres pour 600, plafond 250 : 2 x 250 = 500."""
    paid = paid_claims(np.array([600.0]), np.array([2.0]), 0.0, 250.0)

    assert paid.tolist() == [500.0]


def test_a_contract_without_claim_costs_nothing() -> None:
    paid = paid_claims(np.array([0.0]), np.array([0.0]), 100.0, None)

    assert paid.tolist() == [0.0]


def test_a_claim_under_the_deductible_costs_nothing() -> None:
    paid = paid_claims(np.array([80.0]), np.array([1.0]), 100.0, None)

    assert paid.tolist() == [0.0]


def test_the_worst_segment_comes_first_by_observed_claims() -> None:
    def segment(value: str, observed: float) -> SegmentMargin:
        line = MarginLine(exposure=1, premiums=100, expected_claims=70, observed_claims=observed)
        return SegmentMargin(value, line, line)

    ranked = worst_first([segment("A", 84), segment("D", 158), segment("B", 78)])

    assert [item.value for item in ranked] == ["D", "A", "B"]
