"""Les niveaux de sévérité et les analyses d'un stress test (EXT-135, EXT-139, EXT-140, F-ST-19)."""

import json
from dataclasses import asdict
from datetime import UTC, datetime

import pytest

from app.domain.bank_panel import Bank
from app.domain.stress_scenarios import RECESSION, ShockVariable
from app.domain.stress_severity import SEVERITY_LEVELS, Severity, with_severity
from app.ml.reference_satellite import reference_sensitivity
from app.schemas.stress_tests import to_run_response, to_scenario_response
from app.services.bank_catalogue import load_catalogue
from app.services.stress_test_service import RunStep, build_run

AT = datetime(2026, 11, 17, 12, 0, tzinfo=UTC)


def banks() -> list[Bank]:
    return load_catalogue().banks[:4]


def test_each_level_multiplies_every_shock_by_hand() -> None:
    # Récession : la croissance perd 4 points la première année ; la moitié, 2 ; le double, 8
    growth = {
        level: with_severity(RECESSION, level).value(ShockVariable.GDP_GROWTH, 0)
        for level in Severity
    }

    assert growth == {Severity.LOW: -2.0, Severity.MODERATE: -4.0, Severity.SEVERE: -8.0}
    assert SEVERITY_LEVELS[Severity.MODERATE].factor == 1.0


def test_a_harsher_level_never_leaves_a_bank_better_off() -> None:
    run = build_run(banks(), RECESSION, reference_sensitivity(), AT)

    by_level = {level.severity: level for level in run.severity_levels}
    assert list(by_level) == ["LOW", "MODERATE", "SEVERE"]
    for index in range(len(run.banks)):
        low, moderate, severe = (
            by_level[name].banks[index].lowest_solvency for name in ("LOW", "MODERATE", "SEVERE")
        )
        assert low >= moderate >= severe


def test_the_run_plays_the_chosen_level() -> None:
    moderate = build_run(banks(), RECESSION, reference_sensitivity(), AT)
    severe = build_run(banks(), RECESSION, reference_sensitivity(), AT, severity=Severity.SEVERE)

    assert severe.severity == "SEVERE"
    assert severe.shocks[0].values[0] == pytest.approx(2 * moderate.shocks[0].values[0])
    # Le niveau joué se retrouve dans la comparaison, banque par banque
    played = next(level for level in severe.severity_levels if level.severity == "SEVERE")
    lowest = min([severe.banks[0].indicators[0].start, *severe.banks[0].indicators[0].values])
    assert played.banks[0].lowest_solvency == pytest.approx(lowest)


def test_every_bank_gets_its_breaking_point_tornado_and_credit_risk() -> None:
    run = build_run(banks(), RECESSION, reference_sensitivity(), AT)

    codes = [bank.bank_code for bank in run.banks]
    assert [point.bank_code for point in run.breaking_points] == codes
    assert [tornado.bank_code for tornado in run.tornadoes] == codes
    assert [risk.bank_code for risk in run.credit] == codes
    assert all(len(risk.years) == run.horizon for risk in run.credit)


def test_the_run_is_valid_json_and_reads_back_through_the_contract() -> None:
    run = build_run(banks(), RECESSION, reference_sensitivity(), AT, severity=Severity.LOW)

    content = json.loads(json.dumps(asdict(run), default=str, allow_nan=False))
    response = to_run_response(content)

    assert response.severity == Severity.LOW
    assert len(response.severity_levels) == 3
    assert response.credit[0].regulatory_quantile_loss > response.credit[0].baseline_expected_loss


def test_an_older_run_without_analyses_still_reads() -> None:
    content = json.loads(
        json.dumps(asdict(build_run(banks(), RECESSION, reference_sensitivity(), AT)), default=str)
    )
    for key in ("severity", "severity_levels", "breaking_points", "tornadoes", "credit"):
        del content[key]

    response = to_run_response(content)

    assert response.severity == Severity.MODERATE
    assert response.severity_levels == []


def test_each_scenario_shows_its_shocks_at_every_level() -> None:
    response = to_scenario_response("PREDEFINED", RECESSION)

    assert [level.label for level in response.levels] == ["Faible", "Modéré", "Sévère"]
    severe = response.levels[2].shocks[0]
    assert severe.values[0] == pytest.approx(2 * response.shocks[0].values[0])


def test_the_run_tells_its_steps_in_order_for_the_screen() -> None:
    # EXT-175 : la projection, puis les analyses ; chaque étape à son avancement
    steps: list[tuple[int, str]] = []

    build_run(banks(), RECESSION, reference_sensitivity(), AT, on_step=steps.append)

    assert steps == [RunStep.PROJECTION, RunStep.ANALYSES]
    assert [step[0] for step in steps] == sorted(step[0] for step in steps)
