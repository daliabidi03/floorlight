"""Les banques de l'EBA stressées par notre chaîne et comparées à l'EBA (EXT-172, EXT-173,
F-ST-31) : le profil à la main, le scénario de l'ESRB en écart à la base, la phrase de
validation et la corrélation des rangs."""

import pytest

from app.commands.build_eba_panel import _cumulative_gap
from app.domain.eba_banks import (
    SupervisoryComparison,
    comparison_answer,
    eba_profile,
    gap_reason,
    spearman,
)
from app.domain.stress_scenarios import ShockVariable

ITEMS = {
    "TOTAL_ASSETS": 1000.0,
    "CASH": 80.0,
    "LOANS_GROSS": 600.0,
    "LOANS_IMPAIRMENT": -20.0,
    "SECURITIES": 150.0,
    "DEPOSITS": 700.0,
    "DEMAND_DEPOSITS": 400.0,
    "CET1_CAPITAL": 60.0,
    "RISK_EXPOSURE": 400.0,
    "INTEREST_INCOME": 40.0,
    "INTEREST_EXPENSE": 22.0,
    "NET_FEES": 6.0,
    "OTHER_INCOME": 3.0,
    "ADMINISTRATIVE_EXPENSES": 12.0,
    "DEPRECIATION": 1.0,
    "IMPAIRMENT": 2.0,
    "NET_INCOME": 9.0,
    "NPL_GROSS": 18.0,
    "NPL_IMPAIRMENT": -8.0,
}


def comparison(
    eba: tuple[float, float],
    ours: tuple[float, float],
    main_driver: ShockVariable | None = None,
) -> SupervisoryComparison:
    return SupervisoryComparison("LEI", "Banque", "FR", *eba, *ours, main_driver=main_driver)


class TestProfileByHand:
    def test_the_eba_lines_become_a_stress_profile(self) -> None:
        profile = eba_profile(ITEMS)

        # Prêts nets 600 - 20 ; dépôts à terme 700 - 400 ; marge 40 - 22 ; charges 12 + 1
        assert profile.financing == 580
        assert profile.term_deposits == 300
        assert profile.net_margin == 18
        assert profile.operating_expenses == 13
        # Les dépréciations sont publiées en négatif : la couverture est leur valeur absolue
        assert profile.npl_reserves == 8
        # CET1 60 / 400 = 15 %, le ratio que publie l'EBA
        assert profile.equity / profile.risk_weighted_assets == pytest.approx(0.15)


class TestScenario:
    def test_a_price_gap_to_baseline_compounds(self) -> None:
        # Base +2 % puis +2 % ; adverse -5 % puis -10 % : 0,95 x 0,90 / 1,02² - 1 = -17,82 %
        gaps = _cumulative_gap([2.0, 2.0], [-5.0, -10.0])

        assert gaps[0] == pytest.approx(-6.863, abs=0.001)
        assert gaps[1] == pytest.approx(-17.820, abs=0.001)


class TestComparison:
    def test_the_gap_is_our_depletion_minus_the_ebas(self) -> None:
        item = comparison((14.0, 11.0), (14.5, 10.0))

        assert item.eba_depletion == pytest.approx(3.0)
        assert item.our_depletion == pytest.approx(4.5)
        assert item.gap == pytest.approx(1.5)

    def test_the_reason_follows_the_size_and_the_driver_of_the_gap(self) -> None:
        assert gap_reason(comparison((14.0, 11.0), (14.0, 10.5))).startswith("Même ordre")
        assert gap_reason(comparison((14.0, 11.0), (14.0, 13.0))).startswith("Moins de baisse")
        market = comparison((14.0, 11.0), (14.0, 6.0), main_driver=ShockVariable.EQUITY_MARKET)
        credit = comparison((14.0, 11.0), (14.0, 6.0), main_driver=ShockVariable.UNEMPLOYMENT)
        assert "marchés" in gap_reason(market)
        assert "crédit" in gap_reason(credit)

    def test_the_answer_says_how_many_banks_we_find_the_median_gap_and_the_ranking(
        self,
    ) -> None:
        items = [
            comparison((14.0, 11.0), (14.0, 10.5)),
            comparison((14.0, 12.0), (14.0, 8.0)),
            comparison((14.0, 10.0), (14.0, 7.0)),
        ]

        # Écarts +0,5, +4, +3 : un retrouvé à un point près, médiane +3 points. Baisses de l'EBA
        # 3, 2, 4 (rangs 2, 1, 3) ; les nôtres 3,5, 6, 7 (rangs 1, 2, 3) : somme d² = 2, rho = 0,5
        assert comparison_answer(items) == (
            "Sur 3 banques, notre chaîne retrouve la baisse de l'EBA à un point près pour 1 ; "
            "en médiane, elle voit 3,0 points de baisse en plus, mais elle classe les banques à "
            "peu près comme l'EBA (corrélation des rangs 0,50)."
        )

    def test_the_rank_correlation_by_hand(self) -> None:
        # Même ordre : 1 ; ordre inverse : -1 ; rangs (1,2,3) et (1,3,2) : 1 - 6 x 2 / 24 = 0,5
        assert spearman([1.0, 2.0, 3.0], [10.0, 20.0, 30.0]) == pytest.approx(1.0)
        assert spearman([1.0, 2.0, 3.0], [3.0, 2.0, 1.0]) == pytest.approx(-1.0)
        assert spearman([1.0, 2.0, 3.0], [1.0, 3.0, 2.0]) == pytest.approx(0.5)
        # Des ex aequo partout d'un côté : aucun classement, 0
        assert spearman([3.0, 3.0, 3.0], [1.0, 2.0, 3.0]) == pytest.approx(0.0)
        # Ex aequo partiels : rangs (1,5 ; 1,5 ; 3) et (1 ; 2 ; 3), Pearson = 0,866
        assert spearman([1.0, 1.0, 2.0], [1.0, 2.0, 3.0]) == pytest.approx(0.866, abs=0.001)
