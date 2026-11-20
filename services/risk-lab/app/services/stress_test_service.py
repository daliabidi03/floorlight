"""Lancer un stress test et relire ses résultats (ST-00, ADR-037 D4)."""

from collections.abc import Callable
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from app.domain.bank_panel import BASE_YEAR, Bank, IndicatorCode, indicator_label
from app.domain.credit_vasicek import credit_risk
from app.domain.liquidity_stress import PUBLISHED_LCR_STARTS, liquidity_under_stress
from app.domain.stress_breaking_point import BCT_MINIMUM_SOLVENCY, breaking_point
from app.domain.stress_chain import CreditSensitivity, Projection, project
from app.domain.stress_outcome import DEFAULT_THRESHOLDS, Threshold, outcome_of, zone_of
from app.domain.stress_run import (
    BankPeers,
    BankResult,
    BankTornado,
    IndicatorLine,
    SeverityBank,
    SeverityResult,
    ShockLine,
    StressRun,
)
from app.domain.stress_scenarios import SHOCK_LABELS, Scenario
from app.domain.stress_sensitivity import tornado
from app.domain.stress_severity import SEVERITY_LEVELS, Severity, with_severity
from app.domain.supervisory_results import Authority, peer_position
from app.ml.reference_satellite import reference_sensitivity
from app.services.errors import NotFoundError
from app.services.scenario_service import ScenarioService, bank_of, launchable_bank_of
from app.services.stress_test_repository import StressTestRepository
from app.services.supervisory_catalogue import results_of
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

STRESS_TEST_KIND = "stress_test"


class RunStep:
    """Les étapes d'un stress test, montrées une à une pendant le calcul (EXT-175).

    L'écran lit l'étape à son avancement : chaque étape commence à sa valeur.
    """

    DATA = (10, "Données : les bilans des banques")
    SCENARIO = (25, "Scénario : les chocs au niveau choisi")
    PROJECTION = (40, "Projection : chaque banque, année par année")
    ANALYSES = (65, "Analyses : sensibilités, point de rupture, crédit, liquidité")
    SAVING = (90, "Enregistrement du résultat")


StepReporter = Callable[[tuple[int, str]], None]


class StressRunNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("STRESS_RUN_NOT_FOUND", "Ce stress test n'existe pas.")


def _indicator_line(
    projection: Projection, code: IndicatorCode, threshold: Threshold
) -> IndicatorLine:
    values = [result.indicators[code] for result in projection.years]
    return IndicatorLine(
        code=code.value,
        label=indicator_label(code, projection.bank.bank_type),
        start=projection.start[code],
        values=values,
        zones=[zone_of(value, threshold).value for value in values],
    )


def bank_result(
    projection: Projection, thresholds: dict[IndicatorCode, Threshold] | None = None
) -> BankResult:
    chosen = thresholds or DEFAULT_THRESHOLDS
    outcome = outcome_of(projection, chosen)
    bank = projection.bank
    return BankResult(
        bank_code=bank.code,
        bank_name=bank.name,
        bank_type=bank.bank_type.value,
        origin=bank.origin.value,
        indicators=[_indicator_line(projection, code, chosen[code]) for code in IndicatorCode],
        credit_losses=outcome.credit_losses,
        market_losses=outcome.market_losses,
        revenue_losses=outcome.revenue_losses,
        absorbed_by_depositors=outcome.absorbed_by_depositors,
        equity_impact=outcome.equity_impact,
        capital_need=outcome.capital_need,
        resilience_score=outcome.resilience_score,
        years_before_breach=outcome.years_before_breach,
        worst_zone=outcome.worst_zone.value,
        currency=bank.currency,
    )


def _shock_lines(scenario: Scenario) -> list[ShockLine]:
    return [
        ShockLine(variable.value, SHOCK_LABELS[variable], list(path))
        for variable, path in scenario.shocks.items()
    ]


def _lowest(projection: Projection, code: IndicatorCode) -> float:
    return min([projection.start[code]] + [year.indicators[code] for year in projection.years])


def severity_results(
    banks: list[Bank],
    scenario: Scenario,
    sensitivity: CreditSensitivity,
    thresholds: dict[IndicatorCode, Threshold],
) -> list[SeverityResult]:
    """Les trois niveaux côte à côte (EXT-135) : chocs, solvabilité et liquidité au plus bas."""
    liquidity_red = thresholds[IndicatorCode.LIQUIDITY_RATIO].red
    results = []
    for level in SEVERITY_LEVELS.values():
        scaled = with_severity(scenario, level.severity)
        rows = []
        for bank in banks:
            projection = project(bank, scaled, sensitivity)
            solvency = _lowest(projection, IndicatorCode.SOLVENCY_RATIO)
            liquidity = _lowest(projection, IndicatorCode.LIQUIDITY_RATIO)
            rows.append(
                SeverityBank(
                    bank_code=bank.code,
                    lowest_solvency=solvency,
                    lowest_liquidity=liquidity,
                    capital_need=outcome_of(projection, thresholds).capital_need,
                    is_fragile=solvency < BCT_MINIMUM_SOLVENCY or liquidity < liquidity_red,
                )
            )
        results.append(
            SeverityResult(
                severity=level.severity.value,
                label=level.label,
                factor=level.factor,
                supervisory_analogue=level.supervisory_analogue,
                justification=level.justification,
                shocks=_shock_lines(scaled),
                banks=rows,
            )
        )
    return results


PERCENT = 100.0


def bank_peers(projection: Projection) -> BankPeers:
    """F-ST-23 : la baisse de solvabilité au plus bas, parmi celles de l'EBA et de la Fed."""
    start = projection.start[IndicatorCode.SOLVENCY_RATIO]
    depletion = (start - _lowest(projection, IndicatorCode.SOLVENCY_RATIO)) * PERCENT
    return BankPeers(
        bank_code=projection.bank.code,
        depletion=depletion,
        positions=[peer_position(depletion, results_of(authority)) for authority in Authority],
    )


def build_run(
    banks: list[Bank],
    scenario: Scenario,
    sensitivity: CreditSensitivity,
    at: datetime,
    thresholds: dict[IndicatorCode, Threshold] | None = None,
    severity: Severity = Severity.MODERATE,
    on_step: StepReporter | None = None,
) -> StressRun:
    """Un stress test au niveau choisi, et ce qu'un professionnel en attend (EXT-135 à 140)."""
    chosen = thresholds or DEFAULT_THRESHOLDS
    played = with_severity(scenario, severity)
    if on_step is not None:
        on_step(RunStep.PROJECTION)
    projections = [project(bank, played, sensitivity) for bank in banks]
    if on_step is not None:
        on_step(RunStep.ANALYSES)
    return StressRun(
        id=uuid4(),
        scenario_code=played.code,
        scenario_name=played.name,
        scenario_description=played.description,
        horizon=played.horizon,
        shocks=_shock_lines(played),
        banks=[bank_result(projection, chosen) for projection in projections],
        computed_at=at.isoformat(),
        gdp_sensitivity=sensitivity.gdp_growth,
        unemployment_sensitivity=sensitivity.unemployment,
        rate_sensitivity=sensitivity.policy_rate,
        base_year=BASE_YEAR,
        severity=severity.value,
        severity_levels=severity_results(banks, scenario, sensitivity, chosen),
        breaking_points=[
            breaking_point(bank, played, sensitivity, chosen[IndicatorCode.SOLVENCY_RATIO].red)
            for bank in banks
        ],
        tornadoes=[BankTornado(bank.code, tornado(bank, played, sensitivity)) for bank in banks],
        credit=[credit_risk(projection) for projection in projections],
        liquidity=[
            liquidity_under_stress(projection, PUBLISHED_LCR_STARTS.get(projection.bank.code))
            for projection in projections
        ],
        peers=[bank_peers(projection) for projection in projections],
    )


class StressTestService:
    def __init__(
        self,
        jobs: JobRepository,
        repository: StressTestRepository,
        scenarios: ScenarioService,
        clock: Callable[[], datetime],
    ) -> None:
        self.jobs = jobs
        self.repository = repository
        self.scenarios = scenarios
        self.thresholds = scenarios.thresholds
        self.clock = clock

    def enqueue(
        self,
        author: AuthenticatedUser,
        bank_codes: list[str],
        scenario_codes: list[str],
        severity: Severity = Severity.MODERATE,
    ) -> Job:
        for code in bank_codes:
            launchable_bank_of(code)
        self.scenarios.resolved_mix(author.user_id, scenario_codes)
        parameters = {
            "bank_codes": bank_codes,
            "scenario_codes": scenario_codes,
            "severity": severity.value,
        }
        return self.jobs.enqueue(author.user_id, STRESS_TEST_KIND, parameters, self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        def report(step: tuple[int, str]) -> None:
            progress.report(*step)

        try:
            report(RunStep.DATA)
            banks = [bank_of(str(code)) for code in job.parameters["bank_codes"]]
            report(RunStep.SCENARIO)
            scenario = self.scenarios.resolved_mix(
                job.owner_id, [str(code) for code in job.parameters["scenario_codes"]]
            )
        except NotFoundError as error:
            raise JobFailedError(error.detail) from error
        # Un calcul mis en file avant les niveaux de sévérité (EXT-135) joue le scénario tel quel
        severity = Severity(str(job.parameters.get("severity", Severity.MODERATE.value)))
        run = build_run(
            banks,
            scenario,
            reference_sensitivity(),
            self.clock(),
            self.thresholds.current(),
            severity,
            on_step=report,
        )
        report(RunStep.SAVING)
        self.repository.insert(run, job.owner_id, self.clock())
        return run.id

    def runs(self, author: AuthenticatedUser) -> list[dict[str, Any]]:
        return self.repository.list_of(author.user_id)

    def run_of(self, author: AuthenticatedUser, run_id: UUID) -> dict[str, Any]:
        content = self.repository.find(run_id, author.user_id)
        if content is None:
            raise StressRunNotFoundError
        return content
