"""Scénarios de marché jouables (Phase 6 : FOR-05, ADM-10 ; ADR-025).

Révision : 0034
Précédente : 0033
Créée le : 2026-11-03

- Table `market_scenarios` : un scénario par ligne, sa définition en JSON (actifs, répartition de
  départ, phases, objectif, textes) et sa place dans la liste ; archivé, il ne se lance plus mais
  ses parties restent.
- Table `scenario_runs` : une partie par ligne, à son seul propriétaire ; le scénario y est copié
  au départ, avec la graine et tous les cours générés (révélés séance par séance par l'API).
- Les cinq scénarios livrés (krach, hausse des taux, bulle, flash crash, crise de liquidité), lus
  dans `alembic/data/scenarios_de_marche.json` ; leurs bornes sont vérifiées par le domaine
  (`tests/domain/scenarios/test_scenarios.py`).
"""

import json
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision: str = "0034"
down_revision: str | None = "0033"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

SCENARIOS_FILE = Path(__file__).parent.parent / "data" / "scenarios_de_marche.json"


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE market_scenarios (
            code text PRIMARY KEY CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
            definition jsonb NOT NULL,
            is_archived boolean NOT NULL DEFAULT false,
            display_order integer NOT NULL UNIQUE,
            created_at timestamptz NOT NULL DEFAULT now(),
            updated_at timestamptz NOT NULL DEFAULT now(),
            updated_by uuid
        )
        """
    )
    op.execute(
        """
        CREATE TABLE scenario_runs (
            id uuid PRIMARY KEY,
            owner_id uuid NOT NULL,
            scenario_code text NOT NULL REFERENCES market_scenarios (code),
            scenario jsonb NOT NULL,
            seed bigint NOT NULL,
            closes jsonb NOT NULL,
            step integer NOT NULL CHECK (step >= 0),
            cash numeric(24, 8) NOT NULL,
            quantities jsonb NOT NULL,
            pending jsonb NOT NULL,
            trades jsonb NOT NULL,
            closing_values jsonb NOT NULL,
            status text NOT NULL CHECK (status IN ('IN_PROGRESS', 'FINISHED')),
            is_objective_met boolean,
            final_return double precision,
            started_at timestamptz NOT NULL,
            updated_at timestamptz NOT NULL,
            finished_at timestamptz
        )
        """
    )
    op.execute("CREATE INDEX scenario_runs_by_owner ON scenario_runs (owner_id, started_at DESC)")
    scenarios = json.loads(SCENARIOS_FILE.read_text(encoding="utf-8"))["scenarios"]
    insert = sa.text(
        """
        INSERT INTO market_scenarios (code, definition, display_order)
        VALUES (:code, CAST(:definition AS jsonb), :display_order)
        """
    )
    for position, scenario in enumerate(scenarios, start=1):
        op.get_bind().execute(
            insert,
            {
                "code": scenario["code"],
                "definition": json.dumps(scenario, ensure_ascii=False),
                "display_order": position,
            },
        )


def downgrade() -> None:
    op.execute("DROP TABLE scenario_runs")
    op.execute("DROP TABLE market_scenarios")
