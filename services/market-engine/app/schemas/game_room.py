"""Les échanges de la Salle des jeux (EXT-37 à EXT-41)."""

from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.domain.game_room import NATURE_LABELS, Level, Nature
from app.schemas.catalogue import CamelModel
from app.services.game_room_service import GameOverview, GameRunView

DISCLAIMER = "Simulation éducative — pas un conseil en investissement."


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
    is_passed: bool
    best_score: int | None
    attempts: int


class GameChapterResponse(CamelModel):
    number: int
    title: str
    summary: str
    levels: list[GameLevelResponse]


class GameRoomResponse(CamelModel):
    chapters: list[GameChapterResponse]
    total_score: int = Field(description="Le meilleur score de chaque niveau réussi, additionnés")
    passed_levels: int
    level_count: int
    disclaimer: str = DISCLAIMER


class GameRunResponse(CamelModel):
    id: UUID
    level_code: str
    level_title: str
    nature: Nature
    nature_label: str
    max_drawdown_allowed: float
    scenario_run_id: UUID = Field(description="La partie de scénario : ordres et séances")
    status: str = Field(examples=["PLAYING"], description="PLAYING, PASSED ou FAILED")
    final_return: float | None
    max_drawdown: float | None
    score: int | None
    happened: list[str] = Field(description="Ce qui s'est passé et pourquoi")
    better: list[str] = Field(description="Ce que vous auriez pu mieux faire")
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
                        is_passed=item.is_passed,
                        best_score=item.best_score,
                        attempts=item.attempts,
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
    )


def to_game_run_response(view: GameRunView) -> GameRunResponse:
    run, level = view.run, view.level
    report = run.report or {}
    return GameRunResponse(
        id=run.id,
        level_code=level.code,
        level_title=view.scenario.run.scenario.title,
        nature=level.nature,
        nature_label=NATURE_LABELS[level.nature],
        max_drawdown_allowed=level.max_drawdown,
        scenario_run_id=run.scenario_run_id,
        status=run.status,
        final_return=run.final_return,
        max_drawdown=run.max_drawdown,
        score=run.score,
        happened=list(report.get("happened", [])),
        better=list(report.get("better", [])),
        started_at=run.started_at,
        finished_at=run.finished_at,
    )
