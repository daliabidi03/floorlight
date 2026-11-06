"""L'administration du stress testing (ADM-05, ST-MDL-04, ADR-037 D10) : tout est audité."""

from dataclasses import dataclass, replace
from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Engine

from app.domain.bank_panel import IndicatorCode
from app.domain.stress_outcome import DEFAULT_THRESHOLDS, Threshold, is_ordered
from app.domain.stress_scenarios import Scenario, ShockVariable
from app.services.errors import ServiceError
from app.services.scenario_repository import ScenarioRepository
from app.services.scenario_service import (
    SHARED,
    ListedScenario,
    ScenarioNotFoundError,
    built_in_scenarios,
    check_shocks,
)
from app.services.threshold_repository import ThresholdRepository
from floorlight_audit import Author, record_action

SCENARIO_CREATED = "STRESS_SCENARIO_CREATED"
SCENARIO_UPDATED = "STRESS_SCENARIO_UPDATED"
SCENARIO_ARCHIVED = "STRESS_SCENARIO_ARCHIVED"
SCENARIO_RESTORED = "STRESS_SCENARIO_RESTORED"
THRESHOLD_CHANGED = "STRESS_THRESHOLD_CHANGED"
SCENARIO_TARGET = "STRESS_SCENARIO"
THRESHOLD_TARGET = "STRESS_THRESHOLD"


class ThresholdsNotOrderedError(ServiceError):
    def __init__(self) -> None:
        super().__init__(
            "THRESHOLDS_NOT_ORDERED",
            "Le seuil orange doit être atteint avant le seuil rouge.",
        )


class BuiltInScenarioError(ServiceError):
    def __init__(self) -> None:
        super().__init__(
            "BUILT_IN_SCENARIO",
            "Un modèle prédéfini ou une crise rejouée ne se modifie pas : créez un scénario "
            "partagé à partir de lui.",
        )


@dataclass(frozen=True)
class ManagedScenario:
    kind: str
    scenario: Scenario
    is_archived: bool


@dataclass(frozen=True)
class ManagedThreshold:
    code: IndicatorCode
    threshold: Threshold
    default: Threshold
    changed_at: datetime | None


class StressAdminService:
    def __init__(
        self,
        engine: Engine,
        scenarios: ScenarioRepository,
        thresholds: ThresholdRepository,
    ) -> None:
        self.engine = engine
        self.scenarios = scenarios
        self.thresholds = thresholds

    def managed(self, query: str | None) -> list[ManagedScenario]:
        """Les modèles, les crises et les scénarios partagés, archivés compris."""
        archived = self.scenarios.archived_codes()
        items = [
            *built_in_scenarios(),
            *(ListedScenario(item.kind, item.scenario) for item in self.scenarios.shared()),
        ]
        wanted = (query or "").strip().casefold()
        return [
            ManagedScenario(item.kind, item.scenario, item.scenario.code in archived)
            for item in items
            if wanted in item.scenario.name.casefold()
        ]

    def create(
        self,
        author: Author,
        name: str,
        description: str,
        horizon: int,
        shocks: dict[ShockVariable, tuple[float, ...]],
    ) -> ManagedScenario:
        check_shocks(horizon, shocks)
        scenario_id = uuid4()
        scenario = Scenario(str(scenario_id), name, description, shocks, horizon)
        with self.engine.begin() as connection:
            self.scenarios.write(
                connection, scenario_id, author.user.user_id, SHARED, scenario, author.now
            )
            record_action(
                connection,
                author,
                SCENARIO_CREATED,
                (SCENARIO_TARGET, scenario.code),
                {"name": name},
            )
        return ManagedScenario(SHARED, scenario, is_archived=False)

    def _shared_id(self, code: str) -> UUID:
        if any(item.scenario.code == code for item in built_in_scenarios()):
            raise BuiltInScenarioError
        try:
            return UUID(code)
        except ValueError as error:
            raise ScenarioNotFoundError(code) from error

    def update(
        self,
        author: Author,
        code: str,
        name: str,
        description: str,
        horizon: int,
        shocks: dict[ShockVariable, tuple[float, ...]],
    ) -> ManagedScenario:
        scenario_id = self._shared_id(code)
        check_shocks(horizon, shocks)
        scenario = Scenario(code, name, description, shocks, horizon)
        with self.engine.begin() as connection:
            if not self.scenarios.rewrite_shared(connection, scenario_id, scenario):
                raise ScenarioNotFoundError(code)
            record_action(
                connection, author, SCENARIO_UPDATED, (SCENARIO_TARGET, code), {"name": name}
            )
        return ManagedScenario(SHARED, scenario, code in self.scenarios.archived_codes())

    def set_archived(self, author: Author, code: str, is_archived: bool) -> ManagedScenario:
        """Archiver retire le scénario des tests à venir ; les résultats gardés ne changent pas."""
        found = next((item for item in self.managed(None) if item.scenario.code == code), None)
        if found is None:
            raise ScenarioNotFoundError(code)
        with self.engine.begin() as connection:
            self.scenarios.set_archived(
                connection, code, is_archived, author.user.user_id, author.now
            )
            record_action(
                connection,
                author,
                SCENARIO_ARCHIVED if is_archived else SCENARIO_RESTORED,
                (SCENARIO_TARGET, code),
                {"name": found.scenario.name},
            )
        return replace(found, is_archived=is_archived)

    def managed_thresholds(self) -> list[ManagedThreshold]:
        current = self.thresholds.current()
        changed_at = self.thresholds.changed_at()
        return [
            ManagedThreshold(code, current[code], default, changed_at.get(code))
            for code, default in DEFAULT_THRESHOLDS.items()
        ]

    def set_threshold(
        self, author: Author, code: IndicatorCode, orange: float, red: float
    ) -> ManagedThreshold:
        threshold = replace(DEFAULT_THRESHOLDS[code], orange=orange, red=red)
        if not is_ordered(threshold):
            raise ThresholdsNotOrderedError
        with self.engine.begin() as connection:
            self.thresholds.save(connection, code, threshold, author.user.user_id, author.now)
            record_action(
                connection,
                author,
                THRESHOLD_CHANGED,
                (THRESHOLD_TARGET, code.value),
                {"orange": str(orange), "red": str(red)},
            )
        return ManagedThreshold(code, threshold, DEFAULT_THRESHOLDS[code], author.now)
