"""Les tables `market_scenarios` et `scenario_runs` (migration 0034) : scénarios et parties, écrits
et lus d'un bloc. Une partie se modifie sous verrou (`FOR UPDATE`) : deux clics rapides sur
« Séance suivante » ne jouent pas deux fois la même séance."""

import json
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from enum import StrEnum
from typing import Any
from uuid import UUID

from sqlalchemy import Connection, Engine, RowMapping, text

from app.domain.decimals import without_trailing_zeros
from app.domain.scenarios.definition import Scenario
from app.domain.scenarios.game import RunState, ScenarioOrder, ScenarioTrade
from app.services.scenario_codec import scenario_from_json, scenario_to_json
from floorlight_execution_model import OrderSide

LIST_LIMIT = 100
SELECT_RUN = """
    SELECT id, owner_id, scenario, seed, closes, step, cash, quantities, pending, trades,
           closing_values, status, is_objective_met, final_return, started_at, updated_at,
           finished_at
    FROM scenario_runs WHERE id = :id
"""
SELECT_RUN_FOR_UPDATE = SELECT_RUN + " FOR UPDATE"


class RunStatus(StrEnum):
    IN_PROGRESS = "IN_PROGRESS"
    FINISHED = "FINISHED"


@dataclass(frozen=True, slots=True)
class StoredScenario:
    scenario: Scenario
    is_archived: bool
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class StoredRun:
    id: UUID
    owner_id: UUID
    scenario: Scenario
    seed: int
    closes: tuple[dict[str, Decimal], ...]
    state: RunState
    status: RunStatus
    is_objective_met: bool | None
    final_return: float | None
    started_at: datetime
    updated_at: datetime
    finished_at: datetime | None


@dataclass(frozen=True, slots=True)
class RunSummary:
    id: UUID
    scenario_code: str
    scenario_title: str
    step: int
    session_count: int
    status: RunStatus
    is_objective_met: bool | None
    final_return: float | None
    started_at: datetime
    finished_at: datetime | None


class ScenarioRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def list_scenarios(self, include_archived: bool) -> list[StoredScenario]:
        query = text(
            """
            SELECT definition, is_archived, updated_at FROM market_scenarios
            WHERE :include_archived OR NOT is_archived
            ORDER BY display_order
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"include_archived": include_archived}).mappings()
            return [_scenario(row) for row in rows]

    def find_scenario(self, code: str) -> StoredScenario | None:
        query = text(
            "SELECT definition, is_archived, updated_at FROM market_scenarios WHERE code = :code"
        )
        with self.engine.connect() as connection:
            row = connection.execute(query, {"code": code}).mappings().one_or_none()
        return None if row is None else _scenario(row)

    def run_counts(self) -> dict[str, int]:
        """Nombre de parties de chaque scénario (console d'administration)."""
        query = text("SELECT scenario_code, count(*) AS runs FROM scenario_runs GROUP BY 1")
        with self.engine.connect() as connection:
            return {row.scenario_code: int(row.runs) for row in connection.execute(query)}

    def code_exists(self, connection: Connection, code: str) -> bool:
        query = text("SELECT 1 FROM market_scenarios WHERE code = :code")
        return connection.execute(query, {"code": code}).first() is not None

    def insert_scenario(
        self, connection: Connection, scenario: Scenario, author_id: UUID, now: datetime
    ) -> None:
        """Un nouveau scénario, placé en fin de liste."""
        query = text(
            """
            INSERT INTO market_scenarios (code, definition, display_order, created_at, updated_at,
                                          updated_by)
            VALUES (:code, CAST(:definition AS jsonb),
                    (SELECT coalesce(max(display_order), 0) + 1 FROM market_scenarios),
                    :now, :now, :author_id)
            """
        )
        connection.execute(
            query,
            {
                "code": scenario.code,
                "definition": json.dumps(scenario_to_json(scenario), ensure_ascii=False),
                "now": now,
                "author_id": author_id,
            },
        )

    def update_scenario(
        self, connection: Connection, scenario: Scenario, author_id: UUID, now: datetime
    ) -> bool:
        """Remplace la définition ; faux si le scénario n'existe pas."""
        query = text(
            """
            UPDATE market_scenarios
            SET definition = CAST(:definition AS jsonb), updated_at = :now,
                updated_by = :author_id
            WHERE code = :code
            """
        )
        result = connection.execute(
            query,
            {
                "code": scenario.code,
                "definition": json.dumps(scenario_to_json(scenario), ensure_ascii=False),
                "now": now,
                "author_id": author_id,
            },
        )
        return result.rowcount == 1

    def set_archived(
        self, connection: Connection, code: str, is_archived: bool, author_id: UUID, now: datetime
    ) -> bool:
        """Archive ou rétablit ; faux si le scénario n'existe pas."""
        query = text(
            """
            UPDATE market_scenarios
            SET is_archived = :is_archived, updated_at = :now, updated_by = :author_id
            WHERE code = :code
            """
        )
        result = connection.execute(
            query,
            {"code": code, "is_archived": is_archived, "now": now, "author_id": author_id},
        )
        return result.rowcount == 1

    def insert_run(self, run: StoredRun) -> None:
        query = text(
            """
            INSERT INTO scenario_runs (id, owner_id, scenario_code, scenario, seed, closes, step,
                                       cash, quantities, pending, trades, closing_values, status,
                                       is_objective_met, final_return, started_at, updated_at,
                                       finished_at)
            VALUES (:id, :owner_id, :scenario_code, CAST(:scenario AS jsonb), :seed,
                    CAST(:closes AS jsonb), :step, :cash, CAST(:quantities AS jsonb),
                    CAST(:pending AS jsonb), CAST(:trades AS jsonb),
                    CAST(:closing_values AS jsonb), :status, :is_objective_met, :final_return,
                    :started_at, :updated_at, :finished_at)
            """
        )
        values = {
            "id": run.id,
            "owner_id": run.owner_id,
            "scenario_code": run.scenario.code,
            "scenario": json.dumps(scenario_to_json(run.scenario), ensure_ascii=False),
            "seed": run.seed,
            "closes": json.dumps(
                [{code: str(price) for code, price in row.items()} for row in run.closes]
            ),
            "started_at": run.started_at,
        } | _state_values(run)
        with self.engine.begin() as connection:
            connection.execute(query, values)

    def find_run(self, run_id: UUID) -> StoredRun | None:
        with self.engine.connect() as connection:
            return self._select_run(connection, run_id, for_update=False)

    def lock_run(self, connection: Connection, run_id: UUID) -> StoredRun | None:
        """La partie, verrouillée jusqu'à la fin de la transaction de `connection`."""
        return self._select_run(connection, run_id, for_update=True)

    def save_state(self, connection: Connection, run: StoredRun) -> None:
        query = text(
            """
            UPDATE scenario_runs
            SET step = :step, cash = :cash, quantities = CAST(:quantities AS jsonb),
                pending = CAST(:pending AS jsonb), trades = CAST(:trades AS jsonb),
                closing_values = CAST(:closing_values AS jsonb), status = :status,
                is_objective_met = :is_objective_met, final_return = :final_return,
                updated_at = :updated_at, finished_at = :finished_at
            WHERE id = :id
            """
        )
        connection.execute(query, {"id": run.id} | _state_values(run))

    def list_runs(self, owner_id: UUID) -> list[RunSummary]:
        query = text(
            """
            SELECT id, scenario_code, scenario ->> 'title' AS scenario_title, step,
                   (SELECT sum((phase ->> 'sessions')::int)
                    FROM jsonb_array_elements(scenario -> 'phases') AS phase) AS session_count,
                   status, is_objective_met, final_return, started_at, finished_at
            FROM scenario_runs
            WHERE owner_id = :owner_id
            ORDER BY started_at DESC
            LIMIT :limit
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"owner_id": owner_id, "limit": LIST_LIMIT}).mappings()
            return [
                RunSummary(
                    id=row["id"],
                    scenario_code=row["scenario_code"],
                    scenario_title=row["scenario_title"],
                    step=row["step"],
                    session_count=int(row["session_count"]),
                    status=RunStatus(row["status"]),
                    is_objective_met=row["is_objective_met"],
                    final_return=row["final_return"],
                    started_at=row["started_at"],
                    finished_at=row["finished_at"],
                )
                for row in rows
            ]

    def _select_run(
        self, connection: Connection, run_id: UUID, *, for_update: bool
    ) -> StoredRun | None:
        query = text(SELECT_RUN_FOR_UPDATE if for_update else SELECT_RUN)
        row = connection.execute(query, {"id": run_id}).mappings().one_or_none()
        return None if row is None else _run(row)


def _scenario(row: RowMapping) -> StoredScenario:
    return StoredScenario(
        scenario=scenario_from_json(row["definition"]),
        is_archived=row["is_archived"],
        updated_at=row["updated_at"],
    )


def _state_values(run: StoredRun) -> dict[str, Any]:
    state = run.state
    return {
        "step": state.step,
        "cash": state.cash,
        "quantities": json.dumps({code: str(value) for code, value in state.quantities.items()}),
        "pending": json.dumps(
            [
                {"asset": order.asset, "side": order.side.value, "quantity": str(order.quantity)}
                for order in state.pending
            ]
        ),
        "trades": json.dumps([_trade_to_json(trade) for trade in state.trades]),
        "closing_values": json.dumps([str(value) for value in state.values]),
        "status": run.status.value,
        "is_objective_met": run.is_objective_met,
        "final_return": run.final_return,
        "updated_at": run.updated_at,
        "finished_at": run.finished_at,
    }


def _trade_to_json(trade: ScenarioTrade) -> dict[str, Any]:
    return {
        "session": trade.session,
        "asset": trade.asset,
        "side": trade.side.value,
        "requested": str(trade.requested),
        "quantity": str(trade.quantity),
        "price": str(trade.price),
        "notional": str(trade.notional),
        "commission": str(trade.commission),
        "spreadCost": str(trade.spread_cost),
        "impactCost": str(trade.impact_cost),
    }


def _trade_from_json(data: dict[str, Any]) -> ScenarioTrade:
    return ScenarioTrade(
        session=int(data["session"]),
        asset=data["asset"],
        side=OrderSide(data["side"]),
        requested=Decimal(data["requested"]),
        quantity=Decimal(data["quantity"]),
        price=Decimal(data["price"]),
        notional=Decimal(data["notional"]),
        commission=Decimal(data["commission"]),
        spread_cost=Decimal(data["spreadCost"]),
        impact_cost=Decimal(data["impactCost"]),
    )


def _run(row: RowMapping) -> StoredRun:
    return StoredRun(
        id=row["id"],
        owner_id=row["owner_id"],
        scenario=scenario_from_json(row["scenario"]),
        seed=int(row["seed"]),
        closes=tuple(
            {code: Decimal(price) for code, price in prices.items()} for prices in row["closes"]
        ),
        state=RunState(
            step=row["step"],
            cash=without_trailing_zeros(Decimal(row["cash"])),
            quantities={code: Decimal(value) for code, value in row["quantities"].items()},
            pending=tuple(
                ScenarioOrder(item["asset"], OrderSide(item["side"]), Decimal(item["quantity"]))
                for item in row["pending"]
            ),
            trades=tuple(_trade_from_json(item) for item in row["trades"]),
            values=tuple(Decimal(value) for value in row["closing_values"]),
        ),
        status=RunStatus(row["status"]),
        is_objective_met=row["is_objective_met"],
        final_return=row["final_return"],
        started_at=row["started_at"],
        updated_at=row["updated_at"],
        finished_at=row["finished_at"],
    )
