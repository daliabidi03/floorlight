"""La Salle des jeux (EXT-37 à EXT-41, ADR-047) : des niveaux joués sur le moteur de scénarios.

Une partie de niveau est une partie de scénario ordinaire (mêmes ordres, même modèle d'exécution),
suivie d'un jugement : réussie ou non (F-GAM-01), son score (F-GAM-02) et son rapport (F-GAM-03).
"""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import Connection

from app.domain.game_room import (
    Level,
    LevelOutcome,
    PublicLevelCounts,
    adjusted_scenario,
    drawdown_of,
    level_is_open,
    level_report,
    outcome_of,
    public_level_counts,
    total_score,
    unlocked_levels,
)
from app.domain.game_session import (
    Briefing,
    briefing_of,
    seconds_per_session,
    with_duration,
)
from app.domain.game_tools import (
    AgentAdvice,
    Projection,
    StrategyAdvice,
    one_way_cost,
    project,
    revealed_closes,
    strategy_advice,
    train_agent,
)
from app.domain.placement import start_level_of
from app.domain.scenarios.definition import Scenario
from app.services.audit_outbox import Author, record_action
from app.services.errors import NotFoundError, RuleViolationError
from app.services.game_room_repository import (
    Chapter,
    GameRoomRepository,
    GameRun,
    LeaderboardLine,
    ListingPlace,
)
from app.services.placement_repository import PlacementRepository
from app.services.scenario_service import RunView, ScenarioService

PLAYING = "PLAYING"
PASSED = "PASSED"
# Le niveau réussi, au journal d'audit de core-api, qui en fait une notification (ADR-052 D2)
LEVEL_PASSED = "GAME_LEVEL_PASSED"
RUN_TARGET = "GAME_RUN"
FAILED = "FAILED"


class LevelNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("LEVEL_NOT_FOUND", "Ce niveau n'existe pas.")


class GameRunNotFoundError(NotFoundError):
    def __init__(self) -> None:
        super().__init__("GAME_RUN_NOT_FOUND", "Aucune partie de ce nom parmi les vôtres.")


@dataclass(frozen=True, slots=True)
class LevelProgress:
    level: Level
    scenario_title: str
    scenario_summary: str
    is_open: bool
    is_passed: bool
    best_score: int | None
    attempts: int
    # Désactivé par l'administrateur (EXT-49) : fermé à tous les joueurs
    is_enabled: bool
    # Les places des instruments rejoués, pour une crise réelle (EXT-26) ; aucune sinon
    places: list[ListingPlace]
    # Ce qu'on sait avant de jouer (EXT-152) ; aucun pour un scénario retiré
    briefing: Briefing | None = None


@dataclass(frozen=True, slots=True)
class GamePlacement:
    """Le départ donné par le test de niveau (EXT-249) : le meilleur essai qui compte."""

    start_chapter: int
    start_level: Level
    start_level_title: str
    taken_at: datetime


@dataclass(frozen=True, slots=True)
class GameOverview:
    chapters: list[Chapter]
    levels: list[LevelProgress]
    total_score: int
    # Un administrateur qui teste (EXT-47) : tout est ouvert, rien n'est classé
    is_tester: bool = False
    # Aucun tant que le test de niveau n'est pas passé
    placement: GamePlacement | None = None


@dataclass(frozen=True, slots=True)
class GameRunView:
    run: GameRun
    level: Level
    scenario: RunView
    # Le niveau qui suit dans l'ordre ; aucun après le dernier
    next_level_code: str | None
    # Perte maximale depuis le plus haut, sur les séances déjà jouées
    drawdown_so_far: float


@dataclass(frozen=True, slots=True)
class GameTools:
    """Les outils du joueur sur un actif, à la séance jouée (EXT-39)."""

    asset: str
    asset_name: str
    step: int
    last_close: Decimal
    projections: list[Projection]
    strategies: list[StrategyAdvice]
    agent: AgentAdvice


class GameRoomService:
    def __init__(
        self,
        repository: GameRoomRepository,
        scenarios: ScenarioService,
        placements: PlacementRepository,
        clock: Callable[[], datetime],
    ) -> None:
        self.repository = repository
        self.placements = placements
        self.scenarios = scenarios
        self.clock = clock

    def overview(self, owner_id: UUID, is_tester: bool = False) -> GameOverview:
        """Les niveaux de ce joueur. `is_tester` : un administrateur qui teste (EXT-47)."""
        levels = self.repository.levels()
        runs = self.repository.runs_of(owner_id)
        access = self.repository.access_of(owner_id)
        best: dict[str, int] = {}
        for run in runs:
            if run.status == PASSED and run.score is not None:
                best[run.level_code] = max(best.get(run.level_code, 0), run.score)
        # Un scénario archivé par un administrateur ferme son niveau, sans casser la liste
        definitions = {
            stored.scenario.code: stored.scenario for stored in self.scenarios.playable()
        }
        placement = self._placement_of(owner_id, levels, definitions)
        opened = unlocked_levels(
            levels, set(best), None if placement is None else placement.start_level.position
        )
        places = self.repository.places_of(
            [
                symbol
                for scenario in definitions.values()
                if scenario.history is not None
                for symbol in scenario.history.symbols.values()
            ]
        )
        return GameOverview(
            chapters=self.repository.chapters(),
            levels=[
                LevelProgress(
                    level=level,
                    scenario_title=_title_of(definitions, level),
                    scenario_summary=_summary_of(definitions, level),
                    is_open=level_is_open(
                        level,
                        unlocked=opened,
                        access=access,
                        is_tester=is_tester,
                        is_playable=level.scenario_code in definitions,
                    ),
                    is_passed=level.code in best,
                    best_score=best.get(level.code),
                    attempts=sum(1 for run in runs if run.level_code == level.code),
                    is_enabled=level.is_enabled,
                    places=_places_of(definitions, level, places),
                    briefing=_briefing_of(definitions, level),
                )
                for level in levels
            ],
            total_score=total_score(best),
            is_tester=is_tester,
            placement=placement,
        )

    def _placement_of(
        self, owner_id: UUID, levels: list[Level], definitions: dict[str, Scenario]
    ) -> GamePlacement | None:
        """Le départ de ce joueur, sur un niveau activé et jouable."""
        history = self.placements.history_of(owner_id)
        if history.best_start_chapter is None or history.last_taken_at is None:
            return None
        offered = [
            level for level in levels if level.is_enabled and level.scenario_code in definitions
        ]
        start = start_level_of(offered, history.best_start_chapter)
        if start is None:
            return None
        return GamePlacement(
            start_chapter=start.chapter,
            start_level=start,
            start_level_title=_title_of(definitions, start),
            taken_at=history.last_taken_at,
        )

    def start(
        self,
        owner_id: UUID,
        level_code: str,
        is_tester: bool = False,
        duration_minutes: int | None = None,
    ) -> GameRunView:
        """Une partie commence ; `duration_minutes` (15 à 30) règle ses séances et son horloge."""
        level = self._level(level_code)
        overview = self.overview(owner_id, is_tester)
        progress = next(item for item in overview.levels if item.level.code == level_code)
        if not progress.is_open:
            if not level.is_enabled:
                raise RuleViolationError(
                    "LEVEL_DISABLED", "Ce niveau est fermé pour l'instant par l'administration."
                )
            raise RuleViolationError(
                "LEVEL_LOCKED", "Ce niveau s'ouvre quand le précédent est réussi."
            )
        scenario = self.scenarios.start(
            owner_id,
            level.scenario_code,
            lambda definition: (
                adjusted_scenario(definition, level)
                if duration_minutes is None
                else with_duration(adjusted_scenario(definition, level), duration_minutes)
            ),
        )
        sessions = sum(phase.sessions for phase in scenario.run.scenario.phases)
        run = GameRun(
            id=uuid4(),
            owner_id=owner_id,
            level_code=level.code,
            scenario_run_id=scenario.run.id,
            status=PLAYING,
            final_return=None,
            max_drawdown=None,
            score=None,
            report=None,
            started_at=self.clock(),
            finished_at=None,
            is_test=is_tester,
            duration_minutes=duration_minutes,
            seconds_per_session=(
                None
                if duration_minutes is None
                else seconds_per_session(sessions, duration_minutes)
            ),
        )
        self.repository.insert_run(run)
        return self._view(run, level, scenario)

    def run(self, owner_id: UUID, run_id: UUID, author: Author | None = None) -> GameRunView:
        """La partie ; à la dernière séance jouée, elle est jugée une fois pour toutes. Un niveau
        réussi s'inscrit au journal (`GAME_LEVEL_PASSED`) : core-api prévient le joueur (EXT-53)."""
        run = self.repository.find_run(run_id)
        if run is None or run.owner_id != owner_id:
            raise GameRunNotFoundError
        level = self._level(run.level_code)
        scenario = self.scenarios.run(owner_id, run.scenario_run_id)
        if run.status == PLAYING and scenario.debrief is not None:
            run = self._judged(run, level, scenario)
            passed = (
                self._passed_recorder(run, level, author)
                if run.status == PASSED and author is not None
                else None
            )
            self.repository.finish_run(run, passed)
        return self._view(run, level, scenario)

    def _passed_recorder(
        self, run: GameRun, level: Level, author: Author
    ) -> Callable[[Connection], None]:
        """L'inscription du niveau réussi, dans la transaction qui juge la partie."""
        definitions = {
            stored.scenario.code: stored.scenario for stored in self.scenarios.playable()
        }
        following = sorted(
            (item for item in self.repository.levels() if item.position > level.position),
            key=lambda item: item.position,
        )
        details = {
            "level": level.code,
            "position": str(level.position),
            "title": _title_of(definitions, level),
            "score": str(run.score if run.score is not None else 0),
            "nextTitle": _title_of(definitions, following[0]) if following else "",
            "isTest": str(run.is_test).lower(),
        }

        def record(connection: Connection) -> None:
            record_action(connection, author, LEVEL_PASSED, (RUN_TARGET, str(run.id)), details)

        return record

    def tools(self, owner_id: UUID, run_id: UUID, asset: str) -> GameTools:
        """F-GAM-05 à 07 : modèles, stratégies et agent, sur les seules séances déjà jouées. Le
        tirage dépend de la partie et de la séance : relu, l'avis ne change pas."""
        stored = self.run(owner_id, run_id).scenario.run
        names = {item.code: item.name for item in stored.scenario.assets}
        if asset not in names:
            raise RuleViolationError("UNKNOWN_ASSET", "Cet actif ne fait pas partie de la partie.")
        step = stored.state.step
        closes = revealed_closes(stored.closes, step, asset)
        parameters = self.scenarios.execution_parameters_of(stored)[asset]
        cost = one_way_cost(parameters.spread_bps, parameters.commission_bps)
        seed = stored.seed + step
        quantity = stored.state.quantities.get(asset, Decimal(0))
        return GameTools(
            asset=asset,
            asset_name=names[asset],
            step=step,
            last_close=closes[-1],
            projections=project(closes, seed),
            strategies=strategy_advice(closes, quantity),
            agent=train_agent(closes, quantity > 0, cost, seed),
        )

    def public_counts(self) -> PublicLevelCounts:
        """Les comptes publics des niveaux (ADR-063 D4) : pour l'accueil, sans aucun joueur."""
        playable = {stored.scenario.code for stored in self.scenarios.playable()}
        return public_level_counts(self.repository.levels(), playable)

    def leaderboard(self) -> list[LeaderboardLine]:
        return self.repository.leaderboard()

    def _judged(self, run: GameRun, level: Level, scenario: RunView) -> GameRun:
        debrief = scenario.debrief
        if debrief is None:
            return run
        outcome: LevelOutcome = outcome_of(debrief, level)
        stored = scenario.run
        names = {asset.code: asset.name for asset in stored.scenario.assets}
        happened, better = level_report(
            debrief, stored.state.values, stored.state.trades, level, names
        )
        return GameRun(
            id=run.id,
            owner_id=run.owner_id,
            level_code=run.level_code,
            scenario_run_id=run.scenario_run_id,
            status=PASSED if outcome.is_passed else FAILED,
            final_return=outcome.final_return,
            max_drawdown=outcome.max_drawdown,
            score=outcome.score,
            report={"happened": list(happened), "better": list(better)},
            started_at=run.started_at,
            finished_at=self.clock(),
            is_test=run.is_test,
        )

    def _view(self, run: GameRun, level: Level, scenario: RunView) -> GameRunView:
        following = sorted(
            (item for item in self.repository.levels() if item.position > level.position),
            key=lambda item: item.position,
        )
        return GameRunView(
            run=run,
            level=level,
            scenario=scenario,
            next_level_code=following[0].code if following else None,
            drawdown_so_far=drawdown_of(scenario.run.state.values),
        )

    def _level(self, code: str) -> Level:
        level = next((level for level in self.repository.levels() if level.code == code), None)
        if level is None:
            raise LevelNotFoundError
        return level


def _briefing_of(definitions: dict[str, Scenario], level: Level) -> Briefing | None:
    found = definitions.get(level.scenario_code)
    return (
        None if found is None else briefing_of(adjusted_scenario(found, level), level.max_drawdown)
    )


def _title_of(definitions: dict[str, Scenario], level: Level) -> str:
    found = definitions.get(level.scenario_code)
    return level.code if found is None else found.title


def _summary_of(definitions: dict[str, Scenario], level: Level) -> str:
    found = definitions.get(level.scenario_code)
    return "Ce scénario est retiré pour le moment." if found is None else found.summary


def _places_of(
    definitions: dict[str, Scenario], level: Level, places: dict[str, ListingPlace]
) -> list[ListingPlace]:
    """Les places distinctes des instruments rejoués, dans l'ordre des actifs du scénario."""
    found = definitions.get(level.scenario_code)
    if found is None or found.history is None:
        return []
    listed: list[ListingPlace] = []
    # L'ordre des actifs : celui des symboles est perdu dans le jsonb, qui trie ses clés
    for item in found.assets:
        place = places.get(found.history.symbols.get(item.code, ""))
        if place is not None and place not in listed:
            listed.append(place)
    return listed
