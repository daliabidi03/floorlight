"""Expliquer un stress test enregistré, à partir de ses propres chocs et sensibilités."""

from dataclasses import dataclass
from typing import Any
from uuid import UUID

from app.domain.stress_attribution import (
    BankExplanation,
    BankGap,
    PanelBank,
    explain_bank,
    explain_gap,
    solvency_change,
)
from app.domain.stress_chain import CreditSensitivity, project
from app.domain.stress_scenarios import Scenario, ShockVariable
from app.services.bank_catalogue import load_catalogue
from app.services.scenario_service import bank_of
from app.services.stress_test_service import StressTestService
from floorlight_auth import AuthenticatedUser


def scenario_of(run: dict[str, Any]) -> Scenario:
    """Le scénario tel qu'il a été joué, même s'il a été retiré ou modifié depuis."""
    return Scenario(
        code=run["scenario_code"],
        name=run["scenario_name"],
        description=run["scenario_description"],
        shocks={ShockVariable(line["variable"]): tuple(line["values"]) for line in run["shocks"]},
        horizon=run["horizon"],
    )


def sensitivity_of(run: dict[str, Any]) -> CreditSensitivity:
    return CreditSensitivity(
        gdp_growth=run["gdp_sensitivity"],
        unemployment=run["unemployment_sensitivity"],
        policy_rate=run["rate_sensitivity"],
    )


@dataclass(frozen=True)
class RunExplanation:
    banks: list[BankExplanation]
    panel: list[PanelBank]


class StressExplanationService:
    def __init__(self, tests: StressTestService) -> None:
        self.tests = tests

    def explanations(self, author: AuthenticatedUser, run_id: UUID) -> RunExplanation:
        run = self.tests.run_of(author, run_id)
        scenario = scenario_of(run)
        sensitivity = sensitivity_of(run)
        return RunExplanation(
            banks=[
                explain_bank(bank_of(item["bank_code"]), scenario, sensitivity)
                for item in run["banks"]
            ],
            panel=[
                PanelBank(
                    bank.code,
                    bank.name,
                    solvency_change(project(bank, scenario, sensitivity)),
                )
                for bank in load_catalogue().banks
            ],
        )

    def gap(
        self, author: AuthenticatedUser, run_id: UUID, first_code: str, second_code: str
    ) -> BankGap:
        run = self.tests.run_of(author, run_id)
        return explain_gap(
            bank_of(first_code), bank_of(second_code), scenario_of(run), sensitivity_of(run)
        )
