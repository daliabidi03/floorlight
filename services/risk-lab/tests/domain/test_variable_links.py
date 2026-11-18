"""Les liens entre variables (EXT-166, EXT-167, ADR-095 D3, F-ST-28) : la déduction à la main,
le verrou, la règle de retenue, et les relations estimées sur les séries publiées."""

import numpy as np
import pytest

from app.domain.stress_scenarios import Scenario, ShockVariable
from app.domain.variable_links import Link, LinkForm, derive
from app.ml.variable_links import estimated_links, ols


def link(
    source: ShockVariable,
    target: ShockVariable,
    form: LinkForm,
    coefficient: float,
    lag: int = 0,
    t_value: float = 5.0,
    expected_sign: int = 0,
) -> Link:
    sign = expected_sign or (1 if coefficient > 0 else -1)
    return Link(
        source,
        target,
        form,
        lag,
        coefficient,
        t_value,
        0.5,
        20,
        2000,
        2020,
        "Tunisie",
        "",
        sign,
        "",
    )


TOURISM_TO_GROWTH = link(
    ShockVariable.TOURISM, ShockVariable.GDP_GROWTH, LinkForm.CHANGE_TO_FLOW, 0.1
)
OKUN = link(
    ShockVariable.GDP_GROWTH, ShockVariable.UNEMPLOYMENT, LinkForm.FLOW_TO_LEVEL_CHANGE, -0.2
)
RATE = link(ShockVariable.INFLATION, ShockVariable.POLICY_RATE, LinkForm.LEVEL_TO_LEVEL, 0.5)


def scenario(**shocks: tuple[float, ...]) -> Scenario:
    return Scenario(
        "TEST", "Essai", "", {ShockVariable(name): path for name, path in shocks.items()}
    )


class TestDerivationByHand:
    def test_tourism_moves_growth_which_moves_unemployment(self) -> None:
        # Tourisme -40 %, -40 %, -20 % : variations de -40, 0, +20 ; croissance 0,1 fois :
        # -4, 0, +2 ; chômage (Okun, -0,2) : +0,8, puis +0,8 + 0, puis +0,8 - 0,4 = +0,4
        linked, derived = derive(
            scenario(TOURISM=(-40.0, -40.0, -20.0)), [TOURISM_TO_GROWTH, OKUN], frozenset()
        )

        assert linked.shocks[ShockVariable.GDP_GROWTH] == (-4.0, 0.0, 2.0)
        assert linked.shocks[ShockVariable.UNEMPLOYMENT] == (0.8, 0.8, 0.4)
        assert derived == {ShockVariable.GDP_GROWTH, ShockVariable.UNEMPLOYMENT}

    def test_the_rate_follows_inflation_level(self) -> None:
        linked, _ = derive(scenario(INFLATION=(2.0, 3.0, 1.0)), [RATE], frozenset())

        assert linked.shocks[ShockVariable.POLICY_RATE] == (1.0, 1.5, 0.5)

    def test_a_locked_variable_keeps_the_authors_value(self) -> None:
        linked, derived = derive(
            scenario(TOURISM=(-40.0, -40.0, -20.0), GDP_GROWTH=(-1.0, -1.0, -1.0)),
            [TOURISM_TO_GROWTH, OKUN],
            frozenset({ShockVariable.GDP_GROWTH}),
        )

        assert linked.shocks[ShockVariable.GDP_GROWTH] == (-1.0, -1.0, -1.0)
        # Le chômage suit la croissance verrouillée : +0,2 par an
        assert linked.shocks[ShockVariable.UNEMPLOYMENT] == (0.2, 0.4, 0.6)
        assert derived == {ShockVariable.UNEMPLOYMENT}

    def test_a_lagged_cause_acts_the_next_year(self) -> None:
        lagged = link(
            ShockVariable.EXCHANGE_RATE,
            ShockVariable.GDP_GROWTH,
            LinkForm.CHANGE_TO_FLOW,
            -0.1,
            lag=1,
        )

        linked, _ = derive(scenario(EXCHANGE_RATE=(20.0, 20.0, 20.0)), [lagged], frozenset())

        assert linked.shocks[ShockVariable.GDP_GROWTH] == (0.0, -2.0, 0.0)

    def test_nothing_moves_without_a_moving_cause(self) -> None:
        linked, derived = derive(scenario(REVENUE=(-10.0,)), [TOURISM_TO_GROWTH, OKUN], frozenset())

        assert set(linked.shocks) == {ShockVariable.REVENUE}
        assert derived == set()


class TestRetention:
    def test_a_link_not_significant_or_of_the_wrong_sign_is_not_used(self) -> None:
        weak = link(
            ShockVariable.TOURISM,
            ShockVariable.GDP_GROWTH,
            LinkForm.CHANGE_TO_FLOW,
            0.1,
            t_value=1.5,
        )
        wrong_sign = link(
            ShockVariable.TOURISM,
            ShockVariable.GDP_GROWTH,
            LinkForm.CHANGE_TO_FLOW,
            -0.1,
            t_value=-5.0,
            expected_sign=+1,
        )

        assert not weak.is_retained
        assert not wrong_sign.is_retained
        linked, derived = derive(scenario(TOURISM=(-40.0,)), [weak, wrong_sign], frozenset())
        assert derived == set()
        assert ShockVariable.GDP_GROWTH not in linked.shocks


class TestEstimation:
    def test_least_squares_by_hand(self) -> None:
        # y = 1 + 2x exactement : coefficients 1 et 2, R² = 1
        x = np.asarray([0.0, 1.0, 2.0, 3.0])
        y = 1 + 2 * x + np.asarray([0.01, -0.01, -0.01, 0.01])

        coefficients, t_values, r_squared = ols(y, [x])

        assert coefficients[1] == pytest.approx(2.0, abs=0.01)
        assert r_squared == pytest.approx(1.0, abs=0.001)
        assert t_values[1] > 100

    def test_the_retained_links_on_the_published_series(self) -> None:
        retained = {
            (item.source, item.target): item for item in estimated_links() if item.is_retained
        }

        assert set(retained) == {
            (ShockVariable.TOURISM, ShockVariable.GDP_GROWTH),
            (ShockVariable.GDP_GROWTH, ShockVariable.UNEMPLOYMENT),
            (ShockVariable.INFLATION, ShockVariable.POLICY_RATE),
        }
        # Valeurs du 18/11/2026 (Banque mondiale, Réserve fédérale)
        tourism = retained[(ShockVariable.TOURISM, ShockVariable.GDP_GROWTH)]
        assert tourism.coefficient == pytest.approx(0.116, abs=0.001)
        okun = retained[(ShockVariable.GDP_GROWTH, ShockVariable.UNEMPLOYMENT)]
        assert okun.coefficient == pytest.approx(-0.163, abs=0.001)
        assert all(abs(item.t_value) >= 2 for item in retained.values())

    def test_the_links_not_retained_are_shown_with_their_reason(self) -> None:
        rejected = [item for item in estimated_links() if not item.is_retained]

        assert len(rejected) == 4
        assert all(item.reading for item in rejected)
