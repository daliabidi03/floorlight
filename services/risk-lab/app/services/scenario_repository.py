"""Les scénarios enregistrés : ceux d'un analyste, et ceux que l'administrateur partage."""

import json
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.stress_scenarios import Scenario, ShockVariable

COLUMNS = "id, name, description, kind, horizon, shocks"
# Ce qu'un analyste voit : les siens et les partagés, sauf les archivés
VISIBLE_TO_OWNER = """
    (owner_id = :owner_id OR kind = 'SHARED')
    AND NOT EXISTS (
        SELECT 1 FROM stress_scenario_states AS state
        WHERE state.code = stress_scenarios.id::text AND state.is_archived
    )
"""


@dataclass(frozen=True)
class SavedScenario:
    id: UUID
    kind: str
    scenario: Scenario


def _saved(row: RowMapping) -> SavedScenario:
    return SavedScenario(
        id=row["id"],
        kind=row["kind"],
        scenario=Scenario(
            code=str(row["id"]),
            name=row["name"],
            description=row["description"],
            shocks={
                ShockVariable(variable): tuple(path) for variable, path in row["shocks"].items()
            },
            horizon=row["horizon"],
        ),
    )


def _shocks_json(scenario: Scenario) -> str:
    return json.dumps({variable.value: list(path) for variable, path in scenario.shocks.items()})


class ScenarioRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def write(
        self,
        connection: Connection,
        scenario_id: UUID,
        owner_id: UUID,
        kind: str,
        scenario: Scenario,
        at: datetime,
    ) -> None:
        connection.execute(
            text(
                """
                INSERT INTO stress_scenarios
                    (id, owner_id, name, description, kind, horizon, shocks, created_at)
                VALUES (:id, :owner_id, :name, :description, :kind, :horizon,
                        CAST(:shocks AS jsonb), :at)
                """
            ),
            {
                "id": scenario_id,
                "owner_id": owner_id,
                "name": scenario.name,
                "description": scenario.description,
                "kind": kind,
                "horizon": scenario.horizon,
                "shocks": _shocks_json(scenario),
                "at": at,
            },
        )

    def insert(
        self, scenario_id: UUID, owner_id: UUID, kind: str, scenario: Scenario, at: datetime
    ) -> None:
        with self.engine.begin() as connection:
            self.write(connection, scenario_id, owner_id, kind, scenario, at)

    def rewrite_shared(self, connection: Connection, scenario_id: UUID, scenario: Scenario) -> bool:
        """Remplace le contenu d'un scénario partagé ; faux s'il n'existe pas."""
        result = connection.execute(
            text(
                """
                UPDATE stress_scenarios
                SET name = :name, description = :description, horizon = :horizon,
                    shocks = CAST(:shocks AS jsonb)
                WHERE id = :id AND kind = 'SHARED'
                """
            ),
            {
                "id": scenario_id,
                "name": scenario.name,
                "description": scenario.description,
                "horizon": scenario.horizon,
                "shocks": _shocks_json(scenario),
            },
        )
        return result.rowcount > 0

    def shared(self) -> list[SavedScenario]:
        """Tous les scénarios partagés, archivés compris."""
        query = text(
            f"SELECT {COLUMNS} FROM stress_scenarios WHERE kind = 'SHARED' "  # noqa: S608
            "ORDER BY created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query).mappings().all()
        return [_saved(row) for row in rows]

    def archived_codes(self) -> set[str]:
        query = text("SELECT code FROM stress_scenario_states WHERE is_archived")
        with self.engine.connect() as connection:
            return {row[0] for row in connection.execute(query)}

    def set_archived(
        self,
        connection: Connection,
        code: str,
        is_archived: bool,
        author_id: UUID,
        at: datetime,
    ) -> None:
        connection.execute(
            text(
                """
                INSERT INTO stress_scenario_states (code, is_archived, changed_by, changed_at)
                VALUES (:code, :is_archived, :author_id, :at)
                ON CONFLICT (code) DO UPDATE
                SET is_archived = :is_archived, changed_by = :author_id, changed_at = :at
                """
            ),
            {"code": code, "is_archived": is_archived, "author_id": author_id, "at": at},
        )

    def list_of(self, owner_id: UUID) -> list[SavedScenario]:
        query = text(
            f"SELECT {COLUMNS} FROM stress_scenarios WHERE {VISIBLE_TO_OWNER} "  # noqa: S608
            "ORDER BY created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [_saved(row) for row in rows]

    def find(self, scenario_id: UUID, owner_id: UUID) -> SavedScenario | None:
        query = text(
            f"SELECT {COLUMNS} FROM stress_scenarios "  # noqa: S608
            f"WHERE id = :id AND {VISIBLE_TO_OWNER}"
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"id": scenario_id, "owner_id": owner_id})
                .mappings()
                .one_or_none()
            )
        return None if row is None else _saved(row)

    def delete(self, scenario_id: UUID, owner_id: UUID) -> bool:
        with self.engine.begin() as connection:
            result = connection.execute(
                text(
                    "DELETE FROM stress_scenarios "
                    "WHERE id = :id AND owner_id = :owner_id AND kind <> 'SHARED'"
                ),
                {"id": scenario_id, "owner_id": owner_id},
            )
        return result.rowcount > 0
