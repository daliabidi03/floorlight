"""Les crises rejouées hors des États-Unis (EXT-163, ADR-095 D2, F-ST-27) : les règles à la main,
puis une vraie crise relue dans les séries publiées."""

import pytest

from app.domain.crisis_stories import CRISIS_STORIES, CrisisStory
from app.domain.stress_scenarios import SHOCK_BOUNDS, ShockVariable, out_of_bounds
from app.domain.world_crises import CountryYear, RateSeries, WorldEpisode, world_scenario
from app.services.crisis_catalogue import crisis_sheet, crisis_sheets, world_crisis_scenarios


def year(
    growth: float,
    unemployment: float,
    inflation: float,
    exchange_rate: float,
    equity: float,
    rate: float | None = 5.0,
    tourism: float | None = 1_000.0,
    brent: float | None = 100.0,
) -> CountryYear:
    return CountryYear(
        growth, unemployment, inflation, exchange_rate, equity, rate, rate, tourism, brent
    )


# Trois années d'avant (croissance moyenne de 3 %), puis trois années de crise
MACRO = {
    2007: year(2.0, 10.0, 3.0, 1.0, 0.0),
    2008: year(3.0, 10.0, 3.0, 1.0, 0.0),
    2009: year(4.0, 10.0, 4.0, 1.25, 0.0, tourism=2_000.0, brent=80.0),
    2010: year(-1.0, 12.0, 5.0, 1.50, -20.0, rate=7.0, tourism=1_500.0, brent=40.0),
    2011: year(1.0, 13.0, 4.5, 1.75, 10.0, rate=6.0, tourism=1_000.0, brent=60.0),
    2012: year(2.0, 11.0, 4.0, 2.00, 0.0, rate=5.0, tourism=1_800.0, brent=88.0),
}


def episode(**changes: object) -> WorldEpisode:
    values: dict[str, object] = {
        "code": "TEST",
        "name": "Essai",
        "description": "",
        "country": "TUN",
        "first_year": 2010,
        "rate": RateSeries.LENDING,
    }
    values.update(changes)
    return WorldEpisode(**values)  # type: ignore[arg-type]


class TestByHand:
    def test_each_variable_is_measured_from_before_the_crisis(self) -> None:
        shocks = world_scenario(episode(with_oil=True, with_tourism=True), MACRO).shocks

        # Croissance : écart à la moyenne des trois années d'avant, (2 + 3 + 4) / 3 = 3
        assert shocks[ShockVariable.GDP_GROWTH] == (-4.0, -2.0, -1.0)
        # Chômage, inflation, taux : écart au niveau de 2009
        assert shocks[ShockVariable.UNEMPLOYMENT] == (2.0, 3.0, 1.0)
        assert shocks[ShockVariable.INFLATION] == (1.0, 0.5, 0.0)
        assert shocks[ShockVariable.POLICY_RATE] == (2.0, 1.0, 0.0)
        # Marchés : -20 %, puis +10 % sur ce qui reste : 0,8 fois 1,1 = 0,88, soit -12 %
        assert shocks[ShockVariable.EQUITY_MARKET] == (-20.0, -12.0, -12.0)
        # Change : 1,25 dinar pour un dollar avant ; 1,50 : la monnaie a perdu 20 %
        assert shocks[ShockVariable.EXCHANGE_RATE] == (20.0, 40.0, 60.0)
        # Pétrole et tourisme, en variation depuis 2009
        assert shocks[ShockVariable.OIL_PRICE] == (-50.0, -25.0, 10.0)
        assert shocks[ShockVariable.TOURISM] == (-25.0, -50.0, -10.0)

    def test_a_series_not_published_is_never_invented(self) -> None:
        missing = dict(MACRO)
        missing[2011] = year(1.0, 13.0, 4.5, 1.75, 10.0, rate=None)

        shocks = world_scenario(episode(), missing).shocks

        assert ShockVariable.POLICY_RATE not in shocks
        assert ShockVariable.GDP_GROWTH in shocks

    def test_no_rate_no_oil_no_tourism_unless_asked(self) -> None:
        shocks = world_scenario(episode(rate=RateSeries.NONE), MACRO).shocks

        assert ShockVariable.POLICY_RATE not in shocks
        assert ShockVariable.OIL_PRICE not in shocks
        assert ShockVariable.TOURISM not in shocks

    def test_the_dollar_has_no_exchange_shock(self) -> None:
        shocks = world_scenario(episode(country="USA"), MACRO).shocks

        assert ShockVariable.EXCHANGE_RATE not in shocks

    def test_a_measured_run_is_kept_as_published(self) -> None:
        shocks = world_scenario(episode(deposit_run=(22.8,)), MACRO).shocks

        assert shocks[ShockVariable.DEPOSIT_RUN] == (22.8,)


class TestPublishedSeries:
    def test_the_tunisian_revolution_from_the_world_bank_series(self) -> None:
        sheet = crisis_sheet("TUNISIA_2011")
        assert sheet is not None
        growth = sheet.scenario.shocks[ShockVariable.GDP_GROWTH]

        # Croissance 2011 : -2,047 % ; moyenne 2008 à 2010 : (4,238 + 3,043 + 2,971) / 3 = 3,417
        assert growth[0] == pytest.approx(-5.46, abs=0.01)
        # Chômage : 18,334 % en 2011 contre 13,049 % en 2010
        assert sheet.scenario.shocks[ShockVariable.UNEMPLOYMENT][0] == pytest.approx(5.29)
        assert ShockVariable.POLICY_RATE not in sheet.scenario.shocks
        assert sheet.rate_source is None

    def test_every_replayed_crisis_stays_within_the_editor_bounds(self) -> None:
        for scenario in world_crisis_scenarios():
            assert out_of_bounds(scenario.shocks) == [], scenario.code

    def test_the_bounds_hold_the_observed_extremes(self) -> None:
        # Le rendement grec à 10 ans : +17,3 points en 2012 (ADR-095)
        assert SHOCK_BOUNDS[ShockVariable.POLICY_RATE][1] >= 17.3

    def test_every_crisis_has_a_sheet_with_its_figures(self) -> None:
        sheets = crisis_sheets()

        assert {sheet.scenario.code for sheet in sheets} == {item.code for item in CRISIS_STORIES}
        for sheet in sheets:
            assert sheet.data_figures, sheet.scenario.code


class TestStories:
    @pytest.mark.parametrize("item", CRISIS_STORIES, ids=lambda item: item.code)
    def test_three_to_five_references_each_cited_with_a_secure_link(
        self, item: CrisisStory
    ) -> None:
        assert 3 <= len(item.references) <= 5
        assert all(reference.url.startswith("https://") for reference in item.references)

    @pytest.mark.parametrize("item", CRISIS_STORIES, ids=lambda item: item.code)
    def test_every_figure_and_event_points_to_one_of_its_references(
        self, item: CrisisStory
    ) -> None:
        for figure in item.figures:
            assert 0 <= figure.reference < len(item.references)
        for event in item.timeline:
            assert 0 <= event.reference < len(item.references)
