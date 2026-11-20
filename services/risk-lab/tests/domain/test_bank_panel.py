"""Le panel de banques : chaque profil tiré des chiffres publiés, vérifié à la main."""

import pytest

from app.domain.bank_panel import (
    Bank,
    DataOrigin,
    IndicatorCode,
    deposits_of,
    indicators_of,
    profile_note,
)
from app.services.bank_catalogue import load_catalogue


def bank(code: str) -> Bank:
    found = load_catalogue().find(code)
    assert found is not None
    return found


class TestIslamicBanks:
    def test_the_balance_sheet_comes_from_the_published_tables(self) -> None:
        profile = bank("ISLAMIC-SECTOR").profile

        # Tableau 34 : 5 900 + 1 461 + 146 + 1 011 + 550
        assert profile.financing == pytest.approx(9_068)
        # Part de 7,1 % de 174 339 MDT
        assert profile.total_assets == pytest.approx(12_378.069)
        # Tableau 35 : 3 223 + 4 278 + 1 921
        assert deposits_of(profile) == pytest.approx(9_422)
        assert profile.participatory_deposits == pytest.approx(1_921)

    def test_the_capital_is_deduced_from_the_published_ratios(self) -> None:
        profile = bank("ISLAMIC-SECTOR").profile

        # 125 / 11,2 % = 1 116,07 ; 1 116,07 / 13,4 % = 8 328,9
        assert profile.equity == pytest.approx(1_116.07, abs=0.01)
        assert profile.risk_weighted_assets == pytest.approx(8_328.9, abs=0.1)

    def test_the_indicators_find_the_published_ratios_again(self) -> None:
        indicators = indicators_of(bank("ISLAMIC-SECTOR").profile)

        assert indicators[IndicatorCode.SOLVENCY_RATIO] == pytest.approx(0.134)
        assert indicators[IndicatorCode.NPL_RATIO] == pytest.approx(0.067)
        assert indicators[IndicatorCode.ROE] == pytest.approx(0.112)
        # 94 / 9 068
        assert indicators[IndicatorCode.COST_OF_RISK] == pytest.approx(0.01037, abs=1e-5)


class TestConventionalBanks:
    def test_they_are_the_sector_without_the_islamic_banks(self) -> None:
        profile = bank("CONVENTIONAL-SECTOR").profile
        islamic = bank("ISLAMIC-SECTOR").profile

        assert profile.total_assets + islamic.total_assets == pytest.approx(174_339)
        assert profile.net_income + islamic.net_income == pytest.approx(1_576)
        assert profile.npl_amount + islamic.npl_amount == pytest.approx(19_234)
        assert profile.participatory_deposits == 0

    def test_their_deposits_add_up_to_the_sector(self) -> None:
        profile = bank("CONVENTIONAL-SECTOR").profile
        islamic = bank("ISLAMIC-SECTOR").profile

        assert deposits_of(profile) + deposits_of(islamic) == pytest.approx(114_585)

    def test_their_bad_loans_weigh_more_than_at_the_islamic_banks(self) -> None:
        conventional = indicators_of(bank("CONVENTIONAL-SECTOR").profile)

        # (19 234 - 754) / (132 648 - 11 254) = 15,2 %
        assert conventional[IndicatorCode.NPL_RATIO] == pytest.approx(0.1522, abs=1e-4)


class TestSyntheticBanks:
    def test_no_synthetic_bank_is_offered_and_each_stays_readable_never_named_after_a_real_one(
        self,
    ) -> None:
        catalogue = load_catalogue()
        banks = [item for item in catalogue.banks if item.origin is DataOrigin.SYNTHETIC]

        # Les banques cotées, dont Wifak Bank (islamique), remplacent les six profils (EXT-181)
        assert banks == []
        assert [item.code for item in catalogue.retired] == [
            "CONVENTIONAL-A",
            "CONVENTIONAL-B",
            "CONVENTIONAL-C",
            "ISLAMIC-A",
            "ISLAMIC-B",
            "ISLAMIC-C",
        ]
        assert all(item.name.startswith("Banque ") for item in catalogue.retired)
        assert all(catalogue.find(item.code) is item for item in catalogue.retired)

    def test_only_the_demonstration_bank_can_still_be_launched(self) -> None:
        catalogue = load_catalogue()

        assert catalogue.is_launchable("CONVENTIONAL-C")
        assert not catalogue.is_launchable("CONVENTIONAL-A")
        assert not catalogue.is_launchable("ISLAMIC-C")
        assert catalogue.is_launchable("TN-WIFAK")

    def test_each_fictive_bank_carries_its_label_and_a_real_bank_none(self) -> None:
        assert profile_note("CONVENTIONAL-C", "SYNTHETIC") == "Banque fictive — démonstration"
        assert profile_note("ISLAMIC-A", "SYNTHETIC") == "Profil pédagogique (ancien)"
        assert profile_note("TN-BIAT", "REPORTED") is None

    def test_a_weaker_bank_has_less_capital_and_more_bad_loans(self) -> None:
        strong = indicators_of(bank("CONVENTIONAL-A").profile)
        weak = indicators_of(bank("CONVENTIONAL-C").profile)

        assert weak[IndicatorCode.SOLVENCY_RATIO] < strong[IndicatorCode.SOLVENCY_RATIO]
        assert weak[IndicatorCode.NPL_RATIO] > strong[IndicatorCode.NPL_RATIO]

    def test_the_size_scales_the_balance_sheet_without_moving_the_margin_ratio_of_a_plain_bank(
        self,
    ) -> None:
        average = bank("ISLAMIC-SECTOR").profile
        plain = bank("ISLAMIC-B").profile

        assert plain.total_assets == pytest.approx(average.total_assets * 0.30)
        assert indicators_of(plain)[IndicatorCode.NET_MARGIN] == pytest.approx(
            indicators_of(average)[IndicatorCode.NET_MARGIN]
        )

    def test_a_synthetic_bank_has_no_published_history(self) -> None:
        catalogue = load_catalogue()

        assert catalogue.reported_of(bank("ISLAMIC-A")) == []
        assert catalogue.reported_of(bank("ISLAMIC-SECTOR"))
