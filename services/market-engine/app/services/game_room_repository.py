"""Les chapitres, les niveaux et les parties de la Salle des jeux (EXT-37 à EXT-41)."""

import json
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.game_room import Level, LevelSettings, Nature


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
    # Partie d'un administrateur qui teste un niveau (EXT-47) : jamais classée
    is_test: bool = False
    # La durée choisie (15 à 30 minutes) et le rythme de l'horloge (EXT-153) ; vides avant
    duration_minutes: int | None = None
    seconds_per_session: float | None = None


@dataclass(frozen=True, slots=True)
class PlayerSummary:
    """Le résumé d'un joueur pour le suivi de l'administrateur (EXT-48), depuis sa dernière remise
    à zéro, parties de test exclues."""

    owner_id: UUID
    levels_played: int
    attempts: int
    passed_levels: int
    total_score: int
    # Le plus loin réussi dans l'ordre des niveaux ; aucun si rien n'est réussi
    highest_passed_level: str | None
    highest_passed_position: int | None
    time_spent_seconds: int
    last_activity_at: datetime | None
    progress_reset_at: datetime | None


@dataclass(frozen=True, slots=True)
class LevelStatistics:
    players: int
    passes: int


@dataclass(frozen=True, slots=True)
class LeaderboardLine:
    owner_id: UUID
    score: int
    passed_levels: int


RUN_COLUMNS = (
    "id, owner_id, level_code, scenario_run_id, status, final_return, max_drawdown, score, "
    "report, started_at, finished_at, is_test, duration_minutes, seconds_per_session"
)
# Les parties qui comptent : celles d'après la dernière remise à zéro du joueur (EXT-49)
COUNTED_RUNS = "SELECT * FROM game_runs WHERE reset_at IS NULL"


class GameRoomRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def chapters(self) -> list[Chapter]:
        query = text("SELECT number, title, summary FROM game_chapters ORDER BY number")
        with self.engine.connect() as connection:
            return [Chapter(**row) for row in connection.execute(query).mappings()]

    def levels(self) -> list[Level]:
        query = text(
            "SELECT code, chapter, position, scenario_code, nature, max_drawdown, is_enabled, "
            "capital, session_count FROM game_levels ORDER BY position"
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
                                           started_at, is_test, duration_minutes,
                                           seconds_per_session)
                    VALUES (:id, :owner_id, :level_code, :scenario_run_id, :status, :started_at,
                            :is_test, :duration_minutes, :seconds_per_session)
                    """
                ),
                {
                    "id": run.id,
                    "owner_id": run.owner_id,
                    "level_code": run.level_code,
                    "scenario_run_id": run.scenario_run_id,
                    "status": run.status,
                    "started_at": run.started_at,
                    "is_test": run.is_test,
                    "duration_minutes": run.duration_minutes,
                    "seconds_per_session": run.seconds_per_session,
                },
            )

    def find_run(self, run_id: UUID) -> GameRun | None:
        query = text(f"SELECT {RUN_COLUMNS} FROM game_runs WHERE id = :id")  # noqa: S608
        with self.engine.connect() as connection:
            row = connection.execute(query, {"id": run_id}).mappings().one_or_none()
        return None if row is None else GameRun(**row)

    def runs_of(self, owner_id: UUID) -> list[GameRun]:
        """Les parties qui comptent pour ce joueur : depuis sa dernière remise à zéro."""
        query = text(
            f"SELECT {RUN_COLUMNS} FROM ({COUNTED_RUNS}) AS counted "  # noqa: S608
            "WHERE owner_id = :owner_id ORDER BY started_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [GameRun(**row) for row in rows]

    def finish_run(
        self, run: GameRun, on_finished: Callable[[Connection], None] | None = None
    ) -> None:
        """Une fois seulement : une partie déjà jugée ne change plus. `on_finished` s'exécute dans
        la même transaction, seulement si la partie vient d'être jugée (boîte d'envoi d'audit)."""
        with self.engine.begin() as connection:
            result = connection.execute(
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
            if result.rowcount == 1 and on_finished is not None:
                on_finished(connection)

    def leaderboard(self) -> list[LeaderboardLine]:
        """Le meilleur score de chaque niveau réussi, additionnés par joueur (F-GAM-02). Les parties
        de test d'un administrateur n'y entrent jamais (EXT-47), ni celles d'avant une remise à
        zéro (EXT-49)."""
        query = text(
            f"""
            SELECT owner_id, sum(best) AS score, count(*) AS passed_levels
            FROM (
                SELECT owner_id, level_code, max(score) AS best
                FROM ({COUNTED_RUNS}) AS counted
                WHERE status = 'PASSED' AND NOT is_test
                GROUP BY owner_id, level_code
            ) AS best_by_level
            GROUP BY owner_id
            ORDER BY score DESC, passed_levels DESC, owner_id
            """  # noqa: S608
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [
            LeaderboardLine(row["owner_id"], int(row["score"]), int(row["passed_levels"]))
            for row in rows
        ]

    def levels_updated_at(self) -> dict[str, datetime]:
        """La date du dernier réglage de chaque niveau réglé par un administrateur."""
        query = text("SELECT code, updated_at FROM game_levels WHERE updated_at IS NOT NULL")
        with self.engine.connect() as connection:
            return {row.code: row.updated_at for row in connection.execute(query)}

    def access_of(self, owner_id: UUID) -> dict[str, bool]:
        """Les niveaux que l'administrateur a ouverts ou fermés pour ce joueur (EXT-49)."""
        query = text("SELECT level_code, is_open FROM game_level_access WHERE owner_id = :owner_id")
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id})
            return {row.level_code: row.is_open for row in rows}

    def reset_at_of(self, owner_id: UUID) -> datetime | None:
        query = text("SELECT reset_at FROM game_progress_resets WHERE owner_id = :owner_id")
        with self.engine.connect() as connection:
            return connection.execute(query, {"owner_id": owner_id}).scalar_one_or_none()

    def update_level(
        self,
        connection: Connection,
        code: str,
        settings: LevelSettings,
        author_id: UUID,
        now: datetime,
    ) -> bool:
        result = connection.execute(
            text(
                """
                UPDATE game_levels
                SET is_enabled = :is_enabled, max_drawdown = :max_drawdown, capital = :capital,
                    session_count = :session_count, updated_at = :now, updated_by = :author
                WHERE code = :code
                """
            ),
            {
                "code": code,
                "is_enabled": settings.is_enabled,
                "max_drawdown": settings.max_drawdown,
                "capital": settings.capital,
                "session_count": settings.session_count,
                "now": now,
                "author": author_id,
            },
        )
        return result.rowcount == 1

    def set_access(
        self,
        connection: Connection,
        owner_id: UUID,
        level_code: str,
        is_open: bool | None,
        author_id: UUID,
        now: datetime,
    ) -> None:
        """Ouvert ou fermé pour ce joueur ; `None` rend le niveau à l'ordre des réussites."""
        if is_open is None:
            connection.execute(
                text(
                    "DELETE FROM game_level_access "
                    "WHERE owner_id = :owner_id AND level_code = :level_code"
                ),
                {"owner_id": owner_id, "level_code": level_code},
            )
            return
        connection.execute(
            text(
                """
                INSERT INTO game_level_access (owner_id, level_code, is_open, updated_at,
                                               updated_by)
                VALUES (:owner_id, :level_code, :is_open, :now, :author)
                ON CONFLICT (owner_id, level_code)
                DO UPDATE SET is_open = :is_open, updated_at = :now, updated_by = :author
                """
            ),
            {
                "owner_id": owner_id,
                "level_code": level_code,
                "is_open": is_open,
                "now": now,
                "author": author_id,
            },
        )

    def reset_progress(
        self, connection: Connection, owner_id: UUID, author_id: UUID, now: datetime
    ) -> None:
        """La progression repart de zéro : les parties et les tests de niveau d'avant sont marqués,
        pas effacés."""
        connection.execute(
            text(
                "UPDATE game_runs SET reset_at = :now "
                "WHERE owner_id = :owner_id AND reset_at IS NULL"
            ),
            {"owner_id": owner_id, "now": now},
        )
        connection.execute(
            text(
                "UPDATE game_placements SET reset_at = :now "
                "WHERE owner_id = :owner_id AND reset_at IS NULL"
            ),
            {"owner_id": owner_id, "now": now},
        )
        connection.execute(
            text(
                """
                INSERT INTO game_progress_resets (owner_id, reset_at, reset_by)
                VALUES (:owner_id, :now, :author)
                ON CONFLICT (owner_id) DO UPDATE SET reset_at = :now, reset_by = :author
                """
            ),
            {"owner_id": owner_id, "now": now, "author": author_id},
        )

    def level_statistics(self) -> dict[str, LevelStatistics]:
        """Pour chaque niveau : les joueurs qui l'ont tenté, ceux qui l'ont réussi (hors tests)."""
        query = text(
            f"""
            SELECT level_code,
                   count(DISTINCT owner_id) AS players,
                   count(DISTINCT owner_id) FILTER (WHERE status = 'PASSED') AS passes
            FROM ({COUNTED_RUNS}) AS counted
            WHERE NOT is_test
            GROUP BY level_code
            """  # noqa: S608
        )
        with self.engine.connect() as connection:
            return {
                row.level_code: LevelStatistics(int(row.players), int(row.passes))
                for row in connection.execute(query)
            }

    def player_summaries(self) -> list[PlayerSummary]:
        """Le résumé de chaque joueur (EXT-48). Le temps passé va du début d'une partie à sa
        dernière séance jouée ; la dernière activité est la plus récente de ces séances."""
        query = text(
            f"""
            WITH counted AS ({COUNTED_RUNS}),
            played AS (
                SELECT run.owner_id, run.level_code, run.status, run.score, level.position,
                       run.started_at,
                       coalesce(run.finished_at, scenario.updated_at) AS last_played_at
                FROM counted AS run
                JOIN scenario_runs AS scenario ON scenario.id = run.scenario_run_id
                JOIN game_levels AS level ON level.code = run.level_code
                WHERE NOT run.is_test
            ),
            best AS (
                SELECT owner_id, level_code, max(score) AS score
                FROM played WHERE status = 'PASSED' GROUP BY owner_id, level_code
            ),
            highest AS (
                SELECT DISTINCT ON (owner_id) owner_id, level_code, position
                FROM played WHERE status = 'PASSED'
                ORDER BY owner_id, position DESC
            ),
            players AS (
                SELECT owner_id FROM played
                UNION
                SELECT owner_id FROM game_progress_resets
            )
            SELECT player.owner_id,
                   (SELECT count(DISTINCT level_code) FROM played p
                    WHERE p.owner_id = player.owner_id) AS levels_played,
                   (SELECT count(*) FROM played p WHERE p.owner_id = player.owner_id) AS attempts,
                   (SELECT count(*) FROM best b WHERE b.owner_id = player.owner_id)
                       AS passed_levels,
                   (SELECT coalesce(sum(score), 0) FROM best b
                    WHERE b.owner_id = player.owner_id) AS total_score,
                   highest.level_code AS highest_passed_level,
                   highest.position AS highest_passed_position,
                   (SELECT coalesce(sum(extract(EPOCH FROM last_played_at - started_at)), 0)
                    FROM played p WHERE p.owner_id = player.owner_id) AS time_spent_seconds,
                   (SELECT max(last_played_at) FROM played p
                    WHERE p.owner_id = player.owner_id) AS last_activity_at,
                   reset.reset_at AS progress_reset_at
            FROM players AS player
            LEFT JOIN highest ON highest.owner_id = player.owner_id
            LEFT JOIN game_progress_resets AS reset ON reset.owner_id = player.owner_id
            ORDER BY last_activity_at DESC NULLS LAST, player.owner_id
            """  # noqa: S608
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [
            PlayerSummary(
                owner_id=row["owner_id"],
                levels_played=int(row["levels_played"]),
                attempts=int(row["attempts"]),
                passed_levels=int(row["passed_levels"]),
                total_score=int(row["total_score"]),
                highest_passed_level=row["highest_passed_level"],
                highest_passed_position=row["highest_passed_position"],
                time_spent_seconds=int(row["time_spent_seconds"]),
                last_activity_at=row["last_activity_at"],
                progress_reset_at=row["progress_reset_at"],
            )
            for row in rows
        ]


def _level(row: RowMapping) -> Level:
    capital = row["capital"]
    return Level(
        code=row["code"],
        chapter=row["chapter"],
        position=row["position"],
        scenario_code=row["scenario_code"],
        nature=Nature(row["nature"]),
        max_drawdown=row["max_drawdown"],
        is_enabled=row["is_enabled"],
        capital=None if capital is None else Decimal(capital),
        session_count=row["session_count"],
    )
