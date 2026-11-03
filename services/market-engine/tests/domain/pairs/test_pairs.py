"""Trading de paires (F-STR-07, F-STR-08), sur des exemples calculés à la main, et sans biais
d'anticipation (même contrôle que les stratégies d'un instrument, ADR-021 D2).

Exemples sans frais : B reste à 100, l'écart réduit vaut z = ln(A / 100) / 0,1 (bêta 1, moyenne
nulle, écart-type 0,1) ; seuils 2 (entrée), 0,5 (sortie), 4 (arrêt).
"""

import math
from collections.abc import Sequence
from datetime import date, timedelta
from decimal import Decimal

import pytest
from hypothesis import HealthCheck, given, settings
from hypothesis import strategies as st

from app.domain.backtest.metrics import measure_curve
from app.domain.pairs.engine import (
    Leg,
    PairBar,
    PairCosts,
    PairReason,
    run_pairs,
    run_reference,
)
from app.domain.pairs.model import PairModel, PairRules, estimate_pair
from floorlight_execution_model import OrderSide
from tests.domain.backtest.bars import costs

CAPITAL = Decimal(10_000)
FIRST_DAY = date(2026, 1, 5)
UNIT_MODEL = PairModel(
    beta=1.0, intercept=0.0, spread_mean=0.0, spread_std=0.1, returns_correlation=1.0
)
RULES = PairRules()
FREE = PairCosts(
    a=costs(spread_bps="0", commission_bps="0"), b=costs(spread_bps="0", commission_bps="0")
)


def pair_bars(closes_a: Sequence[float], closes_b: Sequence[float] | None = None) -> list[PairBar]:
    """Séances dont l'ouverture est la clôture de la veille ; B à 100 si rien n'est dit."""
    b = closes_b if closes_b is not None else [100.0] * len(closes_a)
    bars = []
    for index, (close_a, close_b) in enumerate(zip(closes_a, b, strict=True)):
        open_a = closes_a[max(index - 1, 0)]
        open_b = b[max(index - 1, 0)]
        bars.append(
            PairBar(
                FIRST_DAY + timedelta(days=index),
                Decimal(str(open_a)),
                Decimal(str(close_a)),
                Decimal(str(open_b)),
                Decimal(str(close_b)),
            )
        )
    return bars


class TestModel:
    def test_hand_calculated_least_squares(self) -> None:
        # ln B = (0, 1, 2, 3), ln A = (0, 2, 3, 5) : bêta = 8 / 5 = 1,6 ;
        # alpha = 2,5 - 1,6 x 1,5 = 0,1 ; écart = (0 ; 0,4 ; -0,2 ; 0,2), moyenne 0,1,
        # écart-type √(0,2 / 3) = 0,2582
        model = estimate_pair(
            [math.exp(value) for value in (0, 2, 3, 5)], [math.exp(value) for value in (0, 1, 2, 3)]
        )
        assert model is not None
        assert model.beta == pytest.approx(1.6)
        assert model.intercept == pytest.approx(0.1)
        assert model.spread_mean == pytest.approx(0.1)
        assert model.spread_std == pytest.approx(math.sqrt(0.2 / 3))

    def test_no_pair_without_a_positive_link(self) -> None:
        assert estimate_pair([100.0, 90.0, 110.0, 95.0], [100.0, 110.0, 90.0, 104.0]) is None
        assert estimate_pair([100.0, 101.0, 102.0], [50.0, 50.0, 50.0]) is None

    def test_z_score(self) -> None:
        assert UNIT_MODEL.z_score(125.0, 100.0) == pytest.approx(math.log(1.25) / 0.1)

    def test_rules_are_checked(self) -> None:
        with pytest.raises(ValueError, match="Formation"):
            PairRules(formation_days=20)
        with pytest.raises(ValueError, match="sous le seuil d'entrée"):
            PairRules(entry_z=1.0, exit_z=1.0)
        with pytest.raises(ValueError, match="au-dessus du seuil d'entrée"):
            PairRules(entry_z=3.0, stop_z=2.5)


class TestHandCalculatedRuns:
    def test_short_spread_then_exit(self) -> None:
        # Clôture 2 : A à 125, z = 2,23 ≥ 2 : vendre A et acheter B à l'ouverture suivante ;
        # 40 A (5 000 / 125) vendus à 125, 50 B (1 x 40 x 125 / 100) achetés à 100 ;
        # clôture 3 : A à 104, z = 0,39 : sortie à l'ouverture 4 (104), gain 40 x 21 = 840
        run = run_pairs(pair_bars([100, 125, 104, 104]), 0, UNIT_MODEL, RULES, CAPITAL, FREE)

        assert [(trade.leg, trade.side, trade.quantity) for trade in run.trades] == [
            (Leg.A, OrderSide.SELL, Decimal(40)),
            (Leg.B, OrderSide.BUY, Decimal(50)),
            (Leg.A, OrderSide.BUY, Decimal(40)),
            (Leg.B, OrderSide.SELL, Decimal(50)),
        ]
        assert [trade.reason for trade in run.trades] == [PairReason.ENTRY] * 2 + [
            PairReason.EXIT
        ] * 2
        # Clôture 3 : 10 000 - 40 x 104 + 50 x 100 = 10 840
        assert [point.value for point in run.equity] == [
            Decimal(value) for value in (10_000, 10_000, 10_840, 10_840)
        ]
        assert run.equity[2].quantity_a == Decimal(-40)
        assert run.equity[2].quantity_b == Decimal(50)
        assert run.equity[1].z_score == pytest.approx(math.log(1.25) / 0.1)

    def test_long_spread_then_exit(self) -> None:
        # A à 80 : z = -2,23 ; 62 A achetés (5 000 / 80), 49 B vendus (62 x 80 / 100 = 49,6)
        # A revient à 98 (z = -0,20) : gain 62 x 18 = 1 116
        run = run_pairs(pair_bars([100, 80, 98, 98]), 0, UNIT_MODEL, RULES, CAPITAL, FREE)

        assert [(trade.leg, trade.side, trade.quantity) for trade in run.trades[:2]] == [
            (Leg.A, OrderSide.BUY, Decimal(62)),
            (Leg.B, OrderSide.SELL, Decimal(49)),
        ]
        assert run.equity[-1].value == Decimal("11116")

    def test_a_runaway_spread_is_stopped(self) -> None:
        # Vendu à 125, A file à 160 (z = 4,70 ≥ 4) : rachat à 160, perte 40 x 35 = 1 400
        run = run_pairs(pair_bars([100, 125, 160, 160]), 0, UNIT_MODEL, RULES, CAPITAL, FREE)

        assert run.trades[-1].reason is PairReason.STOP
        assert run.equity[-1].value == Decimal("8600")

    def test_after_a_stop_the_pair_waits_for_the_spread_to_come_back(self) -> None:
        """Défaut trouvé le 03/11/2026 sur l'or et l'argent : après un arrêt, l'écart encore au-delà
        du seuil d'entrée faisait rentrer la paire dès le lendemain, puis l'arrêter, et ainsi de
        suite (98 entrées, 97 arrêts en deux ans). Elle attend maintenant que l'écart soit revenu
        près de sa moyenne (|z| ≤ seuil de sortie) avant d'entrer de nouveau."""
        # 125 : entrée (z = 2,23) ; 160 : arrêt (4,70) ; 130 puis 135 : z = 2,62 et 3,00, entre les
        # seuils d'entrée et d'arrêt, mais l'écart n'est pas revenu : aucune entrée
        stuck = run_pairs(
            pair_bars([100, 125, 160, 160, 130, 135, 135]), 0, UNIT_MODEL, RULES, CAPITAL, FREE
        )
        assert [trade.reason for trade in stuck.trades] == [PairReason.ENTRY] * 2 + [
            PairReason.STOP
        ] * 2
        # 103 : z = 0,30, l'écart est revenu ; 125 : nouvelle entrée permise
        back = run_pairs(
            pair_bars([100, 125, 160, 160, 103, 125, 125]), 0, UNIT_MODEL, RULES, CAPITAL, FREE
        )
        assert [trade.reason for trade in back.trades][-2:] == [PairReason.ENTRY] * 2
        assert len(back.trades) == 6

    def test_the_last_session_decides_nothing(self) -> None:
        run = run_pairs(pair_bars([100, 100, 125]), 0, UNIT_MODEL, RULES, CAPITAL, FREE)
        assert run.trades == ()

    def test_costs_are_paid_on_each_leg(self) -> None:
        bars = pair_bars([100, 125, 104, 104])
        paid = run_pairs(bars, 0, UNIT_MODEL, RULES, CAPITAL, PairCosts(a=costs(), b=costs()))
        free = run_pairs(bars, 0, UNIT_MODEL, RULES, CAPITAL, FREE)
        assert paid.equity[-1].value < free.equity[-1].value
        metrics = measure_curve(CAPITAL, [point.value for point in paid.equity], paid.trades)
        assert metrics.trade_count == 4
        assert metrics.fees_paid > 0


def test_reference_buys_half_of_each_and_holds() -> None:
    # Achat à l'ouverture de la séance 2 : 50 A à 100 et 50 B à 100 ; A finit à 120 : 11 000
    run = run_reference(pair_bars([100, 100, 110, 120]), 0, CAPITAL, FREE)

    assert [(trade.leg, trade.quantity) for trade in run.trades] == [
        (Leg.A, Decimal(50)),
        (Leg.B, Decimal(50)),
    ]
    assert run.equity[-1].value == Decimal("11000")


def test_reference_buys_both_legs_even_when_the_impact_is_strong() -> None:
    """Défaut trouvé le 03/11/2026 : réduite d'un lot à la fois, la quantité ne rentrait jamais
    dans le budget quand l'impact de marché était fort, et la référence n'achetait qu'une jambe."""
    # B à 1 : 5 000 unités pour 5 000 ; l'impact les rend plus chères de bien plus de 5 unités
    heavy = costs(impact_coefficient="1", daily_volume="20000")
    run = run_reference(
        pair_bars([100, 100, 110, 120], [1, 1, 1, 1]), 0, CAPITAL, PairCosts(a=heavy, b=heavy)
    )

    assert [trade.leg for trade in run.trades] == [Leg.A, Leg.B]
    for trade in run.trades:
        assert trade.notional + trade.commission <= CAPITAL / 2


daily_moves = st.floats(min_value=-0.08, max_value=0.08, allow_nan=False)


def prices_from(moves: Sequence[float]) -> list[float]:
    closes = [100.0]
    for move in moves:
        closes.append(round(closes[-1] * (1 + move), 2))
    return closes


@settings(max_examples=60, suppress_health_check=[HealthCheck.too_slow])
@given(
    st.lists(daily_moves, min_size=12, max_size=30),
    st.lists(daily_moves, min_size=1, max_size=10),
    st.integers(min_value=3, max_value=10),
)
def test_a_decision_ignores_the_prices_that_follow_it(
    past: list[float], future: list[float], cut: int
) -> None:
    """Jusqu'à la séance `cut - 1`, valeurs et exécutions sont les mêmes, que l'on connaisse ou non
    les cours suivants (ADR-021 D2, appliqué aux paires)."""
    closes = prices_from(past)
    known = pair_bars(closes[:cut])
    rewritten = pair_bars(closes[:cut] + prices_from(future)[1:])
    alone = run_pairs(known, 0, UNIT_MODEL, RULES, CAPITAL, FREE)
    followed = run_pairs(rewritten, 0, UNIT_MODEL, RULES, CAPITAL, FREE)

    assert followed.equity[: cut - 1] == alone.equity[: cut - 1]
    decided_before = [trade for trade in followed.trades if trade.day < known[cut - 1].day]
    assert decided_before == [trade for trade in alone.trades if trade.day < known[cut - 1].day]
