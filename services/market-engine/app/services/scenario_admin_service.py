"""Gestion des scénarios de marché par le formateur et l'administrateur (ADM-10 ; ADR-025 D6).

Liste avec recherche, lecture, création, modification, archivage et rétablissement. Chaque
définition passe les bornes du domaine (422 expliqué). Chaque changement est inscrit au journal
d'audit dans la même transaction (boîte d'envoi, ADR-007 D12). Une partie en cours garde la copie
du scénario prise à son départ : la modifier ne change pas les parties déjà commencées.
"""

import unicodedata
from dataclasses import dataclass

from app.domain.scenarios.definition import Scenario
from app.services.audit_outbox import Author, record_action
from app.services.errors import ConflictError, NotFoundError, RuleViolationError
from app.services.scenario_repository import ScenarioRepository, StoredScenario

AUDIT_TARGET_TYPE = "MARKET_SCENARIO"
CREATED = "MARKET_SCENARIO_CREATED"
UPDATED = "MARKET_SCENARIO_UPDATED"
ARCHIVED = "MARKET_SCENARIO_ARCHIVED"
RESTORED = "MARKET_SCENARIO_RESTORED"


@dataclass(frozen=True, slots=True)
class ManagedScenario:
    stored: StoredScenario
    run_count: int


def _folded(text: str) -> str:
    """Minuscules sans accents : « Crise de liquidité » se trouve en tapant « liquidite »."""
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    return "".join(character for character in decomposed if not unicodedata.combining(character))


def _details(scenario: Scenario) -> dict[str, str]:
    return {
        "title": scenario.title,
        "sessions": str(scenario.session_count),
        "phases": str(len(scenario.phases)),
        "objective": scenario.objective.kind.value,
    }


class ScenarioAdminService:
    def __init__(self, scenarios: ScenarioRepository) -> None:
        self.scenarios = scenarios

    def search(self, query: str | None) -> list[ManagedScenario]:
        counts = self.scenarios.run_counts()
        needle = _folded(query or "").strip()
        return [
            ManagedScenario(stored, counts.get(stored.scenario.code, 0))
            for stored in self.scenarios.list_scenarios(include_archived=True)
            if not needle
            or needle in _folded(stored.scenario.code)
            or needle in _folded(stored.scenario.title)
        ]

    def get(self, code: str) -> ManagedScenario:
        stored = self.scenarios.find_scenario(code)
        if stored is None:
            raise NotFoundError("SCENARIO_NOT_FOUND", f"Aucun scénario ne porte le code {code}.")
        return ManagedScenario(stored, self.scenarios.run_counts().get(code, 0))

    def create(self, scenario: Scenario, author: Author) -> ManagedScenario:
        with self.scenarios.engine.begin() as connection:
            if self.scenarios.code_exists(connection, scenario.code):
                raise ConflictError(
                    "SCENARIO_CODE_TAKEN",
                    f"Le code {scenario.code} est déjà pris : choisissez-en un autre.",
                )
            self.scenarios.insert_scenario(connection, scenario, author.user.user_id, author.now)
            record_action(
                connection, author, CREATED, (AUDIT_TARGET_TYPE, scenario.code), _details(scenario)
            )
        return self.get(scenario.code)

    def update(self, code: str, scenario: Scenario, author: Author) -> ManagedScenario:
        if self.get(code).stored.scenario.history is not None:
            raise RuleViolationError(
                "HISTORICAL_SCENARIO",
                "Une crise réelle ne se modifie pas : ses cours sont ceux qui ont eu lieu.",
            )
        if scenario.code != code:
            raise RuleViolationError(
                "SCENARIO_CODE_CHANGED",
                "Le code d'un scénario ne change pas : ses parties y renvoient.",
            )
        with self.scenarios.engine.begin() as connection:
            if not self.scenarios.update_scenario(
                connection, scenario, author.user.user_id, author.now
            ):
                raise NotFoundError(
                    "SCENARIO_NOT_FOUND", f"Aucun scénario ne porte le code {code}."
                )
            record_action(
                connection, author, UPDATED, (AUDIT_TARGET_TYPE, code), _details(scenario)
            )
        return self.get(code)

    def set_archived(self, code: str, is_archived: bool, author: Author) -> ManagedScenario:
        with self.scenarios.engine.begin() as connection:
            if not self.scenarios.set_archived(
                connection, code, is_archived, author.user.user_id, author.now
            ):
                raise NotFoundError(
                    "SCENARIO_NOT_FOUND", f"Aucun scénario ne porte le code {code}."
                )
            record_action(
                connection,
                author,
                ARCHIVED if is_archived else RESTORED,
                (AUDIT_TARGET_TYPE, code),
                {},
            )
        return self.get(code)
