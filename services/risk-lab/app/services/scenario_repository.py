"""Les scénarios enregistrés par un analyste (table `stress_scenarios`)."""

import json
from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from sqlalchemy import Engine, RowMapping, text

from app.domain.stress_scenarios import Scenario, ShockVariable

COLUMNS = "id, name, description, kind, horizon, shocks"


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


class ScenarioRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def insert(
        self, scenario_id: UUID, owner_id: UUID, kind: str, scenario: Scenario, at: datetime
    ) -> None:
        with self.engine.begin() as connection:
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
                    "shocks": json.dumps(
                        {variable.value: list(path) for variable, path in scenario.shocks.items()}
                    ),
                    "at": at,
                },
            )

    def list_of(self, owner_id: UUID) -> list[SavedScenario]:
        query = text(
            f"SELECT {COLUMNS} FROM stress_scenarios WHERE owner_id = :owner_id "  # noqa: S608
            "ORDER BY created_at DESC"
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id}).mappings().all()
        return [_saved(row) for row in rows]

    def find(self, scenario_id: UUID, owner_id: UUID) -> SavedScenario | None:
        query = text(
            f"SELECT {COLUMNS} FROM stress_scenarios "  # noqa: S608
            "WHERE id = :id AND owner_id = :owner_id"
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
                text("DELETE FROM stress_scenarios WHERE id = :id AND owner_id = :owner_id"),
                {"id": scenario_id, "owner_id": owner_id},
            )
        return result.rowcount > 0
