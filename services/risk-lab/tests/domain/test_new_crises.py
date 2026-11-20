"""Les crises ajoutées le 20/11/2026 (EXT-187) : chocs refaits à la main sur les séries publiées."""

import pytest

from app.domain.crisis_stories import story
from app.domain.stress_scenarios import SHOCK_BOUNDS, Scenario, ShockVariable
from app.domain.world_crises import WORLD_EPISODES
from app.services.crisis_catalogue import crisis_sheet, world_crisis_scenarios

NEW_CRISES = ("TAPER_2013", "CHF_2015", "BREXIT_2016")


def scenario(code: str) -> Scenario:
    return next(item for item in world_crisis_scenarios() if item.code == code)


def test_the_taper_tantrum_replays_the_rupiah_and_the_growth_of_indonesia() -> None:
    shocks = scenario("TAPER_2013").shocks

    # Roupie : 10 461,24 / 9 386,629 - 1 = +11,45 % en 2013 (Banque mondiale, PA.NUS.FCRF)
    assert shocks[ShockVariable.EXCHANGE_RATE][0] == pytest.approx(11.45, abs=0.01)
    # Croissance : 5,557 - (6,224 + 6,17 + 6,03) / 3 = -0,58 point
    assert shocks[ShockVariable.GDP_GROWTH][0] == pytest.approx(-0.58, abs=0.01)


def test_brexit_replays_the_british_ten_year_rate_published_by_the_bank_of_england() -> None:
    shocks = scenario("BREXIT_2016").shocks

    # 1,298 % en 2016 contre 1,903 % en 2015 : -0,60 point (série IUAAMNPY)
    assert shocks[ShockVariable.POLICY_RATE][0] == pytest.approx(-0.6, abs=0.01)
    # Livre : 0,741 / 0,655 - 1 = +13,13 % d'unités de livre par dollar
    assert shocks[ShockVariable.EXCHANGE_RATE][0] == pytest.approx(13.13, abs=0.01)
    sheet = crisis_sheet("BREXIT_2016")
    assert sheet is not None
    assert sheet.rate_source == "Banque d'Angleterre, série IUAAMNPY"


@pytest.mark.parametrize("code", NEW_CRISES)
def test_each_new_crisis_stays_within_the_slider_bounds_and_has_its_sheet(code: str) -> None:
    for variable, path in scenario(code).shocks.items():
        bounds = SHOCK_BOUNDS[variable]
        assert all(bounds[0] <= value <= bounds[1] for value in path), variable
    assert story(code) is not None
    assert crisis_sheet(code) is not None


def test_the_crises_that_leave_the_bounds_are_not_replayed() -> None:
    codes = {episode.code for episode in WORLD_EPISODES}

    # Russie 1998, 1994 et gilts 2022 : un choc hors des bornes d'un curseur (ADR-097 D4)
    assert codes.isdisjoint({"RUSSIA_1998", "BOND_1994", "GILTS_2022"})
