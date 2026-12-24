"""Les échanges de la Salle des jeux (EXT-37 à EXT-41)."""

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.domain.game_room import NATURE_LABELS, Level, Nature
from app.domain.game_tools import (
    PROJECTION_HORIZON,
    AgentAdvice,
    Projection,
    StrategyAction,
    StrategyAdvice,
)
from app.schemas.catalogue import CamelModel
from app.services.game_room_service import GameOverview, GamePlacement, GameRunView, GameTools

DISCLAIMER = "Simulation éducative — pas un conseil en investissement."
TOOLS_METHOD = (
    "Chaque avis est tiré des seules séances déjà jouées. Les modèles et l'agent tirent des "
    "histoires synthétiques calibrées sur ces séances : ils décrivent ce qui est plausible, pas ce "
    "qui va arriver. Vos ordres restent les vôtres, avec le même modèle d'exécution que le trading."
)


class GamePlaceResponse(CamelModel):
    mic: str = Field(examples=["XNYS"])
    name: str
    city: str


class GameBriefingResponse(CamelModel):
    """Ce qu'on sait avant de jouer (EXT-152) ; rien de ce qui va arriver."""

    context: str
    objective: str
    allowed_loss: float = Field(description="Perte maximale permise depuis le plus haut")
    rules: list[str]
    watch: list[str] = Field(description="Ce qu'il faut surveiller pendant la partie")
    sessions: int = Field(description="Séances de la partie telle qu'écrite (15 minutes)")
    is_real: bool = Field(description="Vrai : une crise réelle, dont la durée ne change jamais")


class StartGameRunRequest(CamelModel):
    duration_minutes: Literal[15, 20, 25, 30] | None = Field(
        default=None,
        description="Durée choisie ; plus longue, une partie fictive ou simulée a plus de séances",
    )


class GameLevelResponse(CamelModel):
    code: str = Field(examples=["la-bulle"])
    chapter: int
    position: int
    title: str
    summary: str
    nature: Nature
    nature_label: str = Field(description="« Fictif », « Simulé » ou « Réel », affiché partout")
    max_drawdown: float = Field(
        description="Perte maximale depuis le plus haut, annoncée au départ"
    )
    scenario_code: str
    is_open: bool
    is_enabled: bool = Field(
        description="Faux : désactivé par l'administration, fermé à tous les joueurs (EXT-49)"
    )
    is_passed: bool
    best_score: int | None
    attempts: int
    places: list[GamePlaceResponse] = Field(
        description="Places de cotation des instruments rejoués (crise réelle) ; aucune sinon"
    )
    briefing: GameBriefingResponse | None = Field(
        default=None, description="Le briefing ; aucun pour un scénario retiré"
    )


class GameChapterResponse(CamelModel):
    number: int
    title: str
    summary: str
    levels: list[GameLevelResponse]


class GamePlacementResponse(CamelModel):
    """Où le test de niveau fait commencer (EXT-249) ; les niveaux d'avant restent à jouer."""

    start_chapter: int
    start_level_code: str = Field(examples=["la-bulle"])
    start_level_position: int
    start_level_title: str
    taken_at: datetime


class GameRoomResponse(CamelModel):
    chapters: list[GameChapterResponse]
    total_score: int = Field(description="Le meilleur score de chaque niveau réussi, additionnés")
    passed_levels: int
    level_count: int
    is_tester: bool = Field(
        description="Un administrateur qui teste (EXT-47) : tout est ouvert, rien n'est classé"
    )
    placement: GamePlacementResponse | None = Field(
        default=None,
        description="Le départ donné par le test de niveau ; aucun s'il n'est pas passé",
    )
    disclaimer: str = DISCLAIMER


class GameRunResponse(CamelModel):
    id: UUID
    level_code: str
    level_title: str
    nature: Nature
    nature_label: str
    max_drawdown_allowed: float
    drawdown_so_far: float = Field(
        description="Perte maximale depuis le plus haut, sur les séances déjà jouées"
    )
    next_level_code: str | None = Field(description="Le niveau suivant ; aucun après le dernier")
    scenario_run_id: UUID = Field(description="La partie de scénario : ordres et séances")
    status: str = Field(examples=["PLAYING"], description="PLAYING, PASSED ou FAILED")
    final_return: float | None
    max_drawdown: float | None
    score: int | None
    happened: list[str] = Field(description="Ce qui s'est passé et pourquoi")
    better: list[str] = Field(description="Ce que vous auriez pu mieux faire")
    lesson: str | None = Field(
        default=None, description="La leçon du scénario, donnée une fois la partie jugée"
    )
    inspiration: str | None = Field(
        default=None, description="D'où vient le scénario, donné une fois la partie jugée"
    )
    orders: int = Field(default=0, description="Ordres passés pendant la partie")
    duration_minutes: int | None = Field(
        default=None, description="Durée choisie (15 à 30 minutes) ; vide : celle du scénario"
    )
    seconds_per_session: float | None = Field(
        default=None, description="Le rythme de l'horloge pour finir dans la durée choisie"
    )
    started_at: datetime
    finished_at: datetime | None
    disclaimer: str = DISCLAIMER


class GameLeaderboardLineResponse(CamelModel):
    owner_id: UUID
    score: int
    passed_levels: int


def _level_response(
    progress_level: Level, title: str, summary: str, **state: object
) -> dict[str, object]:
    return {
        "code": progress_level.code,
        "chapter": progress_level.chapter,
        "position": progress_level.position,
        "title": title,
        "summary": summary,
        "nature": progress_level.nature,
        "nature_label": NATURE_LABELS[progress_level.nature],
        "max_drawdown": progress_level.max_drawdown,
        "scenario_code": progress_level.scenario_code,
        **state,
    }


def to_game_placement_response(placement: GamePlacement | None) -> GamePlacementResponse | None:
    if placement is None:
        return None
    return GamePlacementResponse(
        start_chapter=placement.start_chapter,
        start_level_code=placement.start_level.code,
        start_level_position=placement.start_level.position,
        start_level_title=placement.start_level_title,
        taken_at=placement.taken_at,
    )


def to_game_room_response(overview: GameOverview) -> GameRoomResponse:
    chapters = [
        GameChapterResponse(
            number=chapter.number,
            title=chapter.title,
            summary=chapter.summary,
            levels=[
                GameLevelResponse(
                    **_level_response(
                        item.level,
                        item.scenario_title,
                        item.scenario_summary,
                        is_open=item.is_open,
                        is_enabled=item.is_enabled,
                        is_passed=item.is_passed,
                        best_score=item.best_score,
                        attempts=item.attempts,
                        places=[
                            GamePlaceResponse(mic=place.mic, name=place.name, city=place.city)
                            for place in item.places
                        ],
                        briefing=(
                            None
                            if item.briefing is None
                            else GameBriefingResponse(
                                context=item.briefing.context,
                                objective=item.briefing.objective,
                                allowed_loss=item.briefing.allowed_loss,
                                rules=item.briefing.rules,
                                watch=item.briefing.watch,
                                sessions=item.briefing.sessions,
                                is_real=item.briefing.is_real,
                            )
                        ),
                    )
                )
                for item in overview.levels
                if item.level.chapter == chapter.number
            ],
        )
        for chapter in overview.chapters
    ]
    return GameRoomResponse(
        chapters=chapters,
        total_score=overview.total_score,
        passed_levels=sum(1 for item in overview.levels if item.is_passed),
        level_count=len(overview.levels),
        is_tester=overview.is_tester,
        placement=to_game_placement_response(overview.placement),
    )


def to_game_run_response(view: GameRunView) -> GameRunResponse:
    run, level = view.run, view.level
    report = run.report or {}
    scenario = view.scenario.run.scenario
    is_judged = run.status != "PLAYING"
    return GameRunResponse(
        id=run.id,
        level_code=level.code,
        level_title=view.scenario.run.scenario.title,
        nature=level.nature,
        nature_label=NATURE_LABELS[level.nature],
        max_drawdown_allowed=level.max_drawdown,
        drawdown_so_far=view.drawdown_so_far,
        next_level_code=view.next_level_code,
        scenario_run_id=run.scenario_run_id,
        status=run.status,
        final_return=run.final_return,
        max_drawdown=run.max_drawdown,
        score=run.score,
        happened=list(report.get("happened", [])),
        better=list(report.get("better", [])),
        lesson=scenario.lesson if is_judged else None,
        inspiration=scenario.inspiration if is_judged else None,
        orders=len(view.scenario.run.state.trades),
        duration_minutes=run.duration_minutes,
        seconds_per_session=run.seconds_per_session,
        started_at=run.started_at,
        finished_at=run.finished_at,
    )


class ProjectionResponse(CamelModel):
    code: str = Field(examples=["GBM"], description="GBM, MERTON ou ORNSTEIN_UHLENBECK")
    label: str
    is_applicable: bool
    explanation: str
    low: float | None = Field(description="5e centile du cours dans 5 séances")
    median: float | None
    high: float | None = Field(description="95e centile du cours dans 5 séances")
    loss_probability: float | None = Field(description="Part des chemins qui finissent plus bas")


class StrategyAdviceResponse(CamelModel):
    template_id: str
    name: str
    settings: str = Field(description="Les réglages, adaptés à une partie courte")
    action: StrategyAction
    explanation: str


class AgentAdviceResponse(CamelModel):
    is_applicable: bool
    explanation: str
    should_invest: bool | None
    value_invested: float | None = Field(description="Valeur attendue (Q) en étant investi")
    value_in_cash: float | None = Field(description="Valeur attendue (Q) en liquidités")
    agent_average_return: float | None
    reference_average_return: float | None = Field(
        description="« Rester investi » sur les mêmes histoires d'essai"
    )


class GameToolsResponse(CamelModel):
    asset: str
    asset_name: str
    step: int = Field(description="La dernière séance jouée, seule lue avec les précédentes")
    last_close: Decimal
    horizon: int = Field(description="Séances projetées par les modèles")
    projections: list[ProjectionResponse]
    strategies: list[StrategyAdviceResponse]
    agent: AgentAdviceResponse
    method: str = TOOLS_METHOD
    disclaimer: str = DISCLAIMER


def _projection_response(projection: Projection) -> ProjectionResponse:
    return ProjectionResponse(
        code=projection.code,
        label=projection.label,
        is_applicable=projection.is_applicable,
        explanation=projection.explanation,
        low=projection.low,
        median=projection.median,
        high=projection.high,
        loss_probability=projection.loss_probability,
    )


def _strategy_response(advice: StrategyAdvice) -> StrategyAdviceResponse:
    return StrategyAdviceResponse(
        template_id=advice.template_id,
        name=advice.name,
        settings=advice.settings,
        action=advice.action,
        explanation=advice.explanation,
    )


def _agent_response(agent: AgentAdvice) -> AgentAdviceResponse:
    return AgentAdviceResponse(
        is_applicable=agent.is_applicable,
        explanation=agent.explanation,
        should_invest=agent.should_invest,
        value_invested=agent.value_invested,
        value_in_cash=agent.value_in_cash,
        agent_average_return=agent.agent_average_return,
        reference_average_return=agent.reference_average_return,
    )


def to_game_tools_response(tools: GameTools) -> GameToolsResponse:
    return GameToolsResponse(
        asset=tools.asset,
        asset_name=tools.asset_name,
        step=tools.step,
        last_close=tools.last_close,
        horizon=PROJECTION_HORIZON,
        projections=[_projection_response(item) for item in tools.projections],
        strategies=[_strategy_response(item) for item in tools.strategies],
        agent=_agent_response(tools.agent),
    )
