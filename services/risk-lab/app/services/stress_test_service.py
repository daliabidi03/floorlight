"""Lancer un stress test et relire ses résultats (ST-00, ADR-037 D4)."""

from collections.abc import Callable
from datetime import datetime
from typing import Any
from uuid import UUID, uuid4

from app.domain.bank_panel import Bank, IndicatorCode, indicator_label
from app.domain.stress_chain import CreditSensitivity, Projection, project
from app.domain.stress_outcome import DEFAULT_THRESHOLDS, outcome_of, zone_of
from app.domain.stress_run import BankResult, IndicatorLine, ShockLine, StressRun
from app.domain.stress_scenarios import SHOCK_LABELS, Scenario, predefined
from app.ml.reference_satellite import reference_sensitivity
from app.services.bank_catalogue import load_catalogue
from app.services.errors import NotFoundError
from app.services.stress_test_repository import StressTestRepository
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

STRESS_TEST_KIND = "stress_test"


class UnknownBankError(NotFoundError):
    def __init__(self, code: str) -> None:
        super().__init__("BANK_NOT_FOUND", f"Banque inconnue : {code}.")


class UnknownScenarioError(NotFoundError):
    def __init__(self, code: str) -> None:
        super().__init__("SCENARIO_NOT_FOUND", f"Scénario inconnu : {code}.")


class StressRunNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("STRESS_RUN_NOT_FOUND", "Ce stress test n'existe pas.")


def _indicator_line(projection: Projection, code: IndicatorCode) -> IndicatorLine:
    threshold = DEFAULT_THRESHOLDS[code]
    values = [result.indicators[code] for result in projection.years]
    return IndicatorLine(
        code=code.value,
        label=indicator_label(code, projection.bank.bank_type),
        start=projection.start[code],
        values=values,
        zones=[zone_of(value, threshold).value for value in values],
    )


def bank_result(projection: Projection) -> BankResult:
    outcome = outcome_of(projection)
    bank = projection.bank
    return BankResult(
        bank_code=bank.code,
        bank_name=bank.name,
        bank_type=bank.bank_type.value,
        origin=bank.origin.value,
        indicators=[_indicator_line(projection, code) for code in IndicatorCode],
        credit_losses=outcome.credit_losses,
        market_losses=outcome.market_losses,
        revenue_losses=outcome.revenue_losses,
        absorbed_by_depositors=outcome.absorbed_by_depositors,
        equity_impact=outcome.equity_impact,
        capital_need=outcome.capital_need,
        resilience_score=outcome.resilience_score,
        years_before_breach=outcome.years_before_breach,
        worst_zone=outcome.worst_zone.value,
    )


def build_run(
    banks: list[Bank], scenario: Scenario, sensitivity: CreditSensitivity, at: datetime
) -> StressRun:
    return StressRun(
        id=uuid4(),
        scenario_code=scenario.code,
        scenario_name=scenario.name,
        scenario_description=scenario.description,
        horizon=scenario.horizon,
        shocks=[
            ShockLine(variable.value, SHOCK_LABELS[variable], list(path))
            for variable, path in scenario.shocks.items()
        ],
        banks=[bank_result(project(bank, scenario, sensitivity)) for bank in banks],
        computed_at=at.isoformat(),
        gdp_sensitivity=sensitivity.gdp_growth,
        unemployment_sensitivity=sensitivity.unemployment,
        rate_sensitivity=sensitivity.policy_rate,
    )


class StressTestService:
    def __init__(
        self,
        jobs: JobRepository,
        repository: StressTestRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.jobs = jobs
        self.repository = repository
        self.clock = clock

    def enqueue(self, author: AuthenticatedUser, bank_codes: list[str], scenario_code: str) -> Job:
        catalogue = load_catalogue()
        for code in bank_codes:
            if catalogue.find(code) is None:
                raise UnknownBankError(code)
        if predefined(scenario_code) is None:
            raise UnknownScenarioError(scenario_code)
        parameters = {"bank_codes": bank_codes, "scenario_code": scenario_code}
        return self.jobs.enqueue(author.user_id, STRESS_TEST_KIND, parameters, self.clock())

    def run(self, job: Job, progress: ProgressReporter) -> UUID:
        catalogue = load_catalogue()
        banks = [catalogue.find(str(code)) for code in job.parameters["bank_codes"]]
        scenario = predefined(str(job.parameters["scenario_code"]))
        if scenario is None or any(bank is None for bank in banks):
            raise JobFailedError("Le scénario ou une banque n'existe plus.")
        progress.report(30, "Projection des banques, année par année")
        chosen = [bank for bank in banks if bank is not None]
        run = build_run(chosen, scenario, reference_sensitivity(), self.clock())
        progress.report(90, "Enregistrement")
        self.repository.insert(run, job.owner_id, self.clock())
        return run.id

    def runs(self, author: AuthenticatedUser) -> list[dict[str, Any]]:
        return self.repository.list_of(author.user_id)

    def run_of(self, author: AuthenticatedUser, run_id: UUID) -> dict[str, Any]:
        content = self.repository.find(run_id, author.user_id)
        if content is None:
            raise StressRunNotFoundError
        return content
