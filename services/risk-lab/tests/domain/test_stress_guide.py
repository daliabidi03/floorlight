"""Le stress testing dit lui-même pourquoi (EXT-69, EXT-71) : rien n'est laissé sans réponse."""

from app.domain.bank_panel import IndicatorCode
from app.domain.historical_scenarios import EPISODES
from app.domain.stress_guide import (
    DATA_SOURCES,
    HISTORICAL_RATIONALE,
    INDICATOR_GUIDES,
    ISLAMIC_MEMBERS,
    SHARED_RATIONALE,
    TERM_GUIDES,
    VARIABLE_GUIDES,
    Importance,
    ThresholdBasis,
    bank_choice,
    scenario_rationale,
)
from app.domain.stress_scenarios import PREDEFINED_SCENARIOS, ShockVariable


def test_every_indicator_says_what_it_is_why_and_where_its_thresholds_come_from() -> None:
    assert set(INDICATOR_GUIDES) == set(IndicatorCode)
    for guide in INDICATOR_GUIDES.values():
        assert guide.definition and guide.why and guide.basis_text


def test_only_the_solvency_threshold_is_a_rule_and_it_cites_the_bct() -> None:
    regulatory = [
        code for code, guide in INDICATOR_GUIDES.items() if guide.basis is ThresholdBasis.REGULATORY
    ]
    solvency = INDICATOR_GUIDES[IndicatorCode.SOLVENCY_RATIO]

    assert regulatory == [IndicatorCode.SOLVENCY_RATIO]
    assert "10 %" in solvency.basis_text and "2018-06" in solvency.basis_text
    assert solvency.source is not None and solvency.source.url.startswith("https://www.bct.gov.tn")


def test_every_variable_says_what_it_moves() -> None:
    assert set(VARIABLE_GUIDES) == set(ShockVariable)
    assert all(guide.channels for guide in VARIABLE_GUIDES.values())


def test_every_scenario_says_where_its_values_come_from() -> None:
    for scenario in PREDEFINED_SCENARIOS:
        assert scenario_rationale("PREDEFINED", scenario.code) != SHARED_RATIONALE
    for episode in EPISODES:
        assert scenario_rationale("HISTORICAL", episode.code) == HISTORICAL_RATIONALE
    assert scenario_rationale("SHARED", "SHARED-1") == SHARED_RATIONALE


def test_each_bank_says_why_it_is_there_with_official_sites() -> None:
    islamic = bank_choice("ISLAMIC-SECTOR")

    assert islamic.members == ISLAMIC_MEMBERS
    assert [member.name for member in ISLAMIC_MEMBERS] == [
        "Banque Zitouna",
        "Al Baraka Bank Tunisia",
        "Wifak International Bank",
    ]
    assert bank_choice("ISLAMIC-A").members == ()
    assert "fictive" in bank_choice("ISLAMIC-A").why


def test_every_source_is_an_official_https_site() -> None:
    assert all(source.url.startswith("https://") for source in DATA_SOURCES)
    assert all(source.note for source in DATA_SOURCES)


class TestImportanceAndTerms:
    """EXT-177 : un repère d'importance par indicateur, une bulle par terme technique."""

    def test_the_regulatory_floors_come_first(self) -> None:
        critical = {
            code
            for code, guide in INDICATOR_GUIDES.items()
            if guide.importance is Importance.CRITICAL
        }
        assert critical == {IndicatorCode.SOLVENCY_RATIO, IndicatorCode.LIQUIDITY_RATIO}

    def test_every_term_the_subject_names_has_its_bubble(self) -> None:
        codes = {term.code for term in TERM_GUIDES}
        assert {"CET1", "LCR", "NSFR", "PD", "LGD", "VASICEK", "SHAPLEY"} <= codes
        assert all(term.definition and term.why for term in TERM_GUIDES)
