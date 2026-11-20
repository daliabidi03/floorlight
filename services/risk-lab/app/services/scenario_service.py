"""Les scénarios d'un analyste : modèles, crises, siens, générés (ST-SCN-01, 02, 11)."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID, uuid4

from app.domain.bank_panel import Bank
from app.domain.historical_scenarios import EPISODES, historical_scenario
from app.domain.scenario_plausibility import plausibility_index
from app.domain.scenario_ranking import RankedScenario, rank
from app.domain.stress_chain import project
from app.domain.stress_outcome import HeatRow, heat_cells
from app.domain.stress_scenarios import (
    LINKED_SCENARIOS,
    MAX_HORIZON_YEARS,
    PREDEFINED_SCENARIOS,
    Scenario,
    ShockVariable,
    combine,
    out_of_bounds,
)
from app.domain.variable_links import derive
from app.ml.reference_satellite import macro_history, macro_years, reference_sensitivity
from app.ml.scenario_generation import (
    GeneratedScenario,
    ThresholdOutOfReachError,
    monte_carlo,
    reverse_stress_test,
)
from app.ml.variable_links import estimated_links
from app.services.bank_catalogue import load_catalogue
from app.services.crisis_catalogue import world_crisis_scenarios
from app.services.errors import NotFoundError, ServiceError
from app.services.scenario_repository import SavedScenario, ScenarioRepository
from app.services.threshold_repository import ThresholdRepository
from floorlight_auth import AuthenticatedUser
from floorlight_jobs import Job, JobFailedError, JobRepository, ProgressReporter

PREDEFINED = "PREDEFINED"
HISTORICAL = "HISTORICAL"
CUSTOM = "CUSTOM"
MONTE_CARLO = "MONTE_CARLO"
REVERSE = "REVERSE"
SHARED = "SHARED"
SCENARIO_GENERATION_KIND = "scenario_generation"
DEFAULT_SEED = 20261106
MAX_COMBINED = 4


class ScenarioNotFoundError(NotFoundError):
    def __init__(self, code: str) -> None:
        super().__init__("SCENARIO_NOT_FOUND", f"Scénario inconnu : {code}.")


class BankNotFoundError(NotFoundError):
    def __init__(self, code: str) -> None:
        super().__init__("BANK_NOT_FOUND", f"Banque inconnue : {code}.")


class RetiredBankError(ServiceError):
    """Un ancien profil pédagogique : il se relit dans l'historique, il ne se relance plus."""

    status = 422
    title = "Profil retiré"

    def __init__(self, code: str) -> None:
        super().__init__(
            "BANK_RETIRED",
            f"{code} est un ancien profil pédagogique : il reste lisible dans l'historique, mais "
            "un stress test se lance désormais sur une vraie banque.",
        )


def launchable_bank_of(code: str) -> Bank:
    """La banque d'un nouveau stress test : connue, et pas un profil fictif retiré (EXT-181)."""
    bank = bank_of(code)
    if not load_catalogue().is_launchable(code):
        raise RetiredBankError(code)
    return bank


class ScenarioOutOfBoundsError(ServiceError):
    def __init__(self, variables: list[ShockVariable]) -> None:
        names = ", ".join(variable.value for variable in variables)
        super().__init__("SCENARIO_OUT_OF_BOUNDS", f"Écart hors bornes pour : {names}.")


class ScenarioTooLongError(ServiceError):
    def __init__(self) -> None:
        super().__init__(
            "SCENARIO_TOO_LONG",
            f"Une trajectoire compte de 1 à {MAX_HORIZON_YEARS} années, la même pour chaque choc.",
        )


def check_shocks(horizon: int, shocks: dict[ShockVariable, tuple[float, ...]]) -> None:
    """Une trajectoire par choc, de la durée du scénario, dans les bornes de chaque variable."""
    if any(len(path) != horizon for path in shocks.values()):
        raise ScenarioTooLongError
    beyond = out_of_bounds(shocks)
    if beyond:
        raise ScenarioOutOfBoundsError(beyond)


@dataclass(frozen=True)
class ListedScenario:
    kind: str
    scenario: Scenario
    # Les variables que le modèle a déduites par les liens estimés (EXT-167)
    derived: frozenset[ShockVariable] = frozenset()


def _linked(scenario: Scenario) -> ListedScenario:
    """Un scénario publié aux conséquences déduites ; ce que l'auteur fixe est verrouillé."""
    linked, derived = derive(scenario, list(estimated_links()), frozenset(scenario.shocks))
    return ListedScenario(PREDEFINED, linked, frozenset(derived))


def built_in_scenarios() -> list[ListedScenario]:
    macro = macro_years()
    return [
        *(ListedScenario(PREDEFINED, item) for item in PREDEFINED_SCENARIOS),
        # Leurs conséquences déduites par les liens estimés ; ce que l'auteur fixe est verrouillé
        *(_linked(item) for item in LINKED_SCENARIOS),
        *(ListedScenario(HISTORICAL, historical_scenario(item, macro)) for item in EPISODES),
        # Les crises rejouées hors des États-Unis (EXT-163, ADR-095 D2)
        *(ListedScenario(HISTORICAL, scenario) for scenario in world_crisis_scenarios()),
    ]


def bank_of(code: str) -> Bank:
    bank = load_catalogue().find(code)
    if bank is None:
        raise BankNotFoundError(code)
    return bank


class ScenarioService:
    def __init__(
        self,
        jobs: JobRepository,
        repository: ScenarioRepository,
        thresholds: ThresholdRepository,
        clock: Callable[[], datetime],
        seed: int = DEFAULT_SEED,
    ) -> None:
        self.jobs = jobs
        self.repository = repository
        self.thresholds = thresholds
        self.clock = clock
        self.seed = seed

    def built_ins(self) -> list[ListedScenario]:
        """Les modèles et les crises rejouées en service, archivés exceptés."""
        return self._active_built_ins()

    def _active_built_ins(self) -> list[ListedScenario]:
        archived = self.repository.archived_codes()
        return [item for item in built_in_scenarios() if item.scenario.code not in archived]

    def listed(self, author: AuthenticatedUser) -> list[ListedScenario]:
        saved = self.repository.list_of(author.user_id)
        return [
            *self._active_built_ins(),
            *(ListedScenario(item.kind, item.scenario) for item in saved),
        ]

    def resolve(self, owner_id: UUID, code: str) -> Scenario:
        built_in = next(
            (item.scenario for item in self._active_built_ins() if item.scenario.code == code),
            None,
        )
        if built_in is not None:
            return built_in
        try:
            saved = self.repository.find(UUID(code), owner_id)
        except ValueError as error:
            raise ScenarioNotFoundError(code) from error
        if saved is None:
            raise ScenarioNotFoundError(code)
        return saved.scenario

    def resolved_mix(self, owner_id: UUID, codes: list[str]) -> Scenario:
        """Un scénario, ou plusieurs combinés (ST-SCN-10)."""
        scenarios = [self.resolve(owner_id, code) for code in codes]
        if len(scenarios) == 1:
            return scenarios[0]
        name = " + ".join(item.name for item in scenarios)
        return combine(scenarios, "+".join(codes), name)

    def save(
        self,
        author: AuthenticatedUser,
        name: str,
        description: str,
        horizon: int,
        shocks: dict[ShockVariable, tuple[float, ...]],
    ) -> SavedScenario:
        check_shocks(horizon, shocks)
        scenario_id = uuid4()
        scenario = Scenario(str(scenario_id), name, description, shocks, horizon)
        self.repository.insert(scenario_id, author.user_id, CUSTOM, scenario, self.clock())
        return SavedScenario(scenario_id, CUSTOM, scenario)

    def delete(self, author: AuthenticatedUser, scenario_id: UUID) -> None:
        if not self.repository.delete(scenario_id, author.user_id):
            raise ScenarioNotFoundError(str(scenario_id))

    def ranking(self, author: AuthenticatedUser, bank_code: str) -> list[RankedScenario]:
        """ST-SCN-11 : du scénario qui mérite le plus d'attention à celui qui en mérite le moins."""
        bank = bank_of(bank_code)
        sensitivity = reference_sensitivity()
        history = macro_history()
        thresholds = self.thresholds.current()
        ranked = [
            rank(
                project(bank, item.scenario, sensitivity),
                plausibility_index(item.scenario, history),
                thresholds,
            )
            for item in self.listed(author)
        ]
        return sorted(ranked, key=lambda item: -item.weight)

    def heatmap(self, author: AuthenticatedUser, bank_code: str) -> list[HeatRow]:
        """ST-RES-05 : chaque scénario, chaque indicateur, pour une banque."""
        bank = bank_of(bank_code)
        sensitivity = reference_sensitivity()
        thresholds = self.thresholds.current()
        return [
            HeatRow(
                item.scenario.code,
                item.scenario.name,
                heat_cells(project(bank, item.scenario, sensitivity), thresholds),
            )
            for item in self.listed(author)
        ]

    def enqueue_generation(
        self, author: AuthenticatedUser, bank_code: str, kind: str, threshold: float | None
    ) -> Job:
        bank_of(bank_code)
        parameters = {"bank_code": bank_code, "kind": kind, "threshold": threshold}
        return self.jobs.enqueue(author.user_id, SCENARIO_GENERATION_KIND, parameters, self.clock())

    def _generated(self, job: Job, progress: ProgressReporter) -> GeneratedScenario:
        bank = bank_of(str(job.parameters["bank_code"]))
        history = macro_history()
        sensitivity = reference_sensitivity()
        if job.parameters["kind"] == MONTE_CARLO:
            return monte_carlo(
                bank,
                history,
                sensitivity,
                self.seed,
                lambda done: progress.report(10 + int(80 * done), "Tirage des années"),
            )
        try:
            return reverse_stress_test(
                bank, float(job.parameters["threshold"]), history, sensitivity
            )
        except ThresholdOutOfReachError as error:
            raise JobFailedError(str(error)) from error

    def run_generation(self, job: Job, progress: ProgressReporter) -> UUID:
        generated = self._generated(job, progress)
        scenario_id = uuid4()
        self.repository.insert(
            scenario_id,
            job.owner_id,
            str(job.parameters["kind"]),
            generated.scenario,
            self.clock(),
        )
        return scenario_id
