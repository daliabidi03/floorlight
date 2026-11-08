"""Salle des jeux (EXT-37 à EXT-41, ADR-047) : chapitres, niveaux, parties, scénarios nouveaux.

Révision : 0048
Précédente : 0047
Créée le : 2026-11-08

Relit `alembic/data/salle_des_jeux.json`, construit par
`data/seeds/salle-des-jeux/construire_salle_des_jeux.py`. Les scénarios nouveaux rejoignent ceux
de l'Académie, après eux ; un niveau rejoue un scénario avec une perte maximale à respecter.
"""

import json
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision: str = "0048"
down_revision: str | None = "0047"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

GAME_FILE = Path(__file__).parent.parent / "data" / "salle_des_jeux.json"


def upgrade() -> None:
    game = json.loads(GAME_FILE.read_text(encoding="utf-8"))
    connection = op.get_bind()
    last_order = connection.execute(
        sa.text("SELECT coalesce(max(display_order), 0) FROM market_scenarios")
    ).scalar_one()
    for offset, scenario in enumerate(game["scenarios"], start=1):
        connection.execute(
            sa.text(
                """
                INSERT INTO market_scenarios (code, definition, display_order)
                VALUES (:code, CAST(:definition AS jsonb), :display_order)
                """
            ),
            {
                "code": scenario["code"],
                "definition": json.dumps(scenario),
                "display_order": last_order + offset,
            },
        )
    op.execute(
        """
        CREATE TABLE game_chapters (
            number smallint PRIMARY KEY CHECK (number > 0),
            title text NOT NULL,
            summary text NOT NULL
        )
        """
    )
    op.execute(
        """
        CREATE TABLE game_levels (
            code text PRIMARY KEY CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
            chapter smallint NOT NULL REFERENCES game_chapters (number),
            position smallint NOT NULL UNIQUE CHECK (position > 0),
            scenario_code text NOT NULL REFERENCES market_scenarios (code),
            nature text NOT NULL CHECK (nature IN ('FICTIVE', 'SIMULATED', 'REAL')),
            max_drawdown double precision NOT NULL CHECK (max_drawdown > 0 AND max_drawdown < 1)
        )
        """
    )
    op.execute(
        """
        CREATE TABLE game_runs (
            id uuid PRIMARY KEY,
            owner_id uuid NOT NULL,
            level_code text NOT NULL REFERENCES game_levels (code),
            scenario_run_id uuid NOT NULL UNIQUE REFERENCES scenario_runs (id),
            status text NOT NULL CHECK (status IN ('PLAYING', 'PASSED', 'FAILED')),
            final_return double precision,
            max_drawdown double precision,
            score integer CHECK (score >= 0),
            report jsonb,
            started_at timestamptz NOT NULL,
            finished_at timestamptz
        )
        """
    )
    op.execute(
        "CREATE INDEX game_runs_by_owner ON game_runs (owner_id, level_code, started_at DESC)"
    )
    for chapter in game["chapters"]:
        connection.execute(
            sa.text(
                "INSERT INTO game_chapters (number, title, summary) "
                "VALUES (:number, :title, :summary)"
            ),
            chapter,
        )
    for level in game["levels"]:
        connection.execute(
            sa.text(
                """
                INSERT INTO game_levels (code, chapter, position, scenario_code, nature,
                                         max_drawdown)
                VALUES (:code, :chapter, :position, :scenarioCode, :nature, :maxDrawdown)
                """
            ),
            level,
        )


def downgrade() -> None:
    game = json.loads(GAME_FILE.read_text(encoding="utf-8"))
    op.execute("DROP TABLE game_runs")
    op.execute("DROP TABLE game_levels")
    op.execute("DROP TABLE game_chapters")
    codes = {"codes": [scenario["code"] for scenario in game["scenarios"]]}
    # Les parties jouées sur ces scénarios partent avec eux : sinon leur clé étrangère bloque
    op.get_bind().execute(
        sa.text("DELETE FROM scenario_runs WHERE scenario_code = ANY(:codes)"), codes
    )
    op.get_bind().execute(sa.text("DELETE FROM market_scenarios WHERE code = ANY(:codes)"), codes)
