"""Les chapitres, les niveaux et les parties de la Salle des jeux (EXT-37 à EXT-41)."""

import json
from dataclasses import dataclass
from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Engine, RowMapping, text

from app.domain.game_room import Level, Nature


@dataclass(frozen=True, slots=True)
class Chapter:
    number: int
    title: str
    summary: str


@dataclass(frozen=True, slots=True)
class ListingPlace:
    """La place où se cote un instrument du catalogue (EXT-26) : son code MIC et sa ville."""

    mic: str
    name: str
    city: str


@dataclass(frozen=True, slots=True)
class GameRun:
    id: UUID
    owner_id: UUID
    level_code: str
    scenario_run_id: UUID
    status: str
    final_return: float | None
    max_drawdown: float | None
    score: int | None
    report: dict[str, Any] | None
    started_at: datetime
    finished_at: datetime | None


@dataclass(frozen=True, slots=True)
class LeaderboardLine:
    owner_id: UUID
    score: int
    passed_levels: int


RUN_COLUMNS = (
    "id, owner_id, level_code, scenario_run_id, status, final_return, max_drawdown, score, "
    "report, started_at, finished_at"
)


class GameRoomRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def chapters(self) -> list[Chapter]:
        query = text("SELECT number, title, summary FROM game_chapters ORDER BY number")
        with self.engine.connect() as connection:
            return [Chapter(**row) for row in connection.execute(query).mappings()]

    def levels(self) -> list[Level]:
        query = text(
            "SELECT code, chapter, position, scenario_code, nature, max_drawdown "
            "FROM game_levels ORDER BY position"
        )
        with self.engine.connect() as connection:
            return [_level(row) for row in connection.execute(query).mappings()]

    def places_of(self, symbols: list[str]) -> dict[str, ListingPlace]:
        """La place de cotation de chaque instrument qui en a une (le change n'en a pas)."""
        query = text(
            """
            SELECT instrument.symbol, place.mic, place.name, place.city
            FROM instruments AS instrument
            JOIN place_registry AS place ON place.market_code = instrument.market_code
            WHERE instrument.symbol = ANY(:symbols)
            """
        )
        with self.engine.connect() as connection:
            return {
                row.symbol: ListingPlace(row.mic, row.name, row.city)
                for row in connection.execute(query, {"symbols": symbols})
            }

    def insert_run(self, run: GameRun) -> None:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO game_runs (id, owner_id, level_code, scenario_run_id, status,
                                           started_at)
                    VALUES (:id, :owner_id, :level_code, :scenario_run_id, :status, :started_at)
                    """
                ),
                {
                    "id": run.id,
                    "owner_id": run.owner_id,
                    "level_code": run.level_code,
                    "scenario_run_id": run.scenario_run_id,
                    "status": run.status,
                    "started_at": run.started_at,
                },
            )

    def find_run(self, run_id: UUID) -> GameRun | None:
        query = text(f"SELECT {RUN_COLUMNS} FROM game_runs WHERE id = :id")  # noqa: S608
        with self.engine.connect() as connection:
            row = connection.execute(query, {"id": run_id}).mappings().one_or_none()
        return None if row is None else GameRun(**row)

    def runs_of(self, owner_id: UUID) -> list[GameRun]:
        query = text(
            f"SELECT {RUN_COLUMNS} FROM game_runs "  # noqa: S608
            "WHERE owner_id = :owner_id ORDER BY started_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [GameRun(**row) for row in rows]

    def finish_run(self, run: GameRun) -> None:
        """Une fois seulement : une partie déjà jugée ne change plus."""
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    UPDATE game_runs
                    SET status = :status, final_return = :final_return,
                        max_drawdown = :max_drawdown, score = :score,
                        report = CAST(:report AS jsonb), finished_at = :finished_at
                    WHERE id = :id AND status = 'PLAYING'
                    """
                ),
                {
                    "id": run.id,
                    "status": run.status,
                    "final_return": run.final_return,
                    "max_drawdown": run.max_drawdown,
                    "score": run.score,
                    "report": json.dumps(run.report),
                    "finished_at": run.finished_at,
                },
            )

    def leaderboard(self) -> list[LeaderboardLine]:
        """Le meilleur score de chaque niveau réussi, additionnés par joueur (F-GAM-02)."""
        query = text(
            """
            SELECT owner_id, sum(best) AS score, count(*) AS passed_levels
            FROM (
                SELECT owner_id, level_code, max(score) AS best
                FROM game_runs
                WHERE status = 'PASSED'
                GROUP BY owner_id, level_code
            ) AS best_by_level
            GROUP BY owner_id
            ORDER BY score DESC, passed_levels DESC, owner_id
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [
            LeaderboardLine(row["owner_id"], int(row["score"]), int(row["passed_levels"]))
            for row in rows
        ]


def _level(row: RowMapping) -> Level:
    return Level(
        code=row["code"],
        chapter=row["chapter"],
        position=row["position"],
        scenario_code=row["scenario_code"],
        nature=Nature(row["nature"]),
        max_drawdown=row["max_drawdown"],
    )
