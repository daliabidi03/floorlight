"""Les ETF (EXT-244, ADR-113) : huit fonds cotés au catalogue.

Révision : 0056
Précédente : 0055
Créée le : 2026-12-23

Relit `alembic/data/etf.json`, écrit par `task data:etf`. Un ETF s'achète et se vend comme une
action (classe EQUITY : mêmes ordres, mêmes chocs de scénario) ; `attributes.isEtf` le distingue.
Aucun secteur : il en regroupe plusieurs.
"""

import json
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

revision: str = "0056"
down_revision: str | None = "0055"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

FUNDS_FILE = Path(__file__).parents[1] / "data" / "etf.json"


def upgrade() -> None:
    funds = json.loads(FUNDS_FILE.read_text(encoding="utf-8"))["funds"]
    connection = op.get_bind()
    last_order = connection.execute(
        sa.text("SELECT coalesce(max(display_order), 0) FROM instruments")
    ).scalar_one()
    for position, fund in enumerate(funds, start=1):
        connection.execute(
            sa.text(
                "INSERT INTO instruments (symbol, name, asset_class, market_code, currency, "
                "tick_size, lot_size, description, attributes, history_symbol, reference_price, "
                "reference_price_as_of, reference_price_source, provider_price_scale, "
                "quote_provider, quote_delay_minutes, display_order) VALUES (:symbol, :name, "
                "'EQUITY', :marketCode, :currency, CAST(:tickSize AS numeric), 1, :description, "
                "CAST(:attributes AS jsonb), :historySymbol, CAST(:referencePrice AS numeric), "
                "CAST(:referencePriceAsOf AS date), :referencePriceSource, "
                "CAST(:providerPriceScale AS numeric), :quoteProvider, :quoteDelayMinutes, :order)"
            ),
            {
                **fund,
                "attributes": json.dumps(fund["attributes"], ensure_ascii=False),
                "order": last_order + position,
            },
        )
        connection.execute(
            sa.text(
                "INSERT INTO simulation_parameters (symbol, model, parameters, "
                "default_parameters) VALUES (:symbol, :model, CAST(:parameters AS jsonb), "
                "CAST(:parameters AS jsonb))"
            ),
            {
                "symbol": fund["symbol"],
                "model": fund["model"],
                "parameters": json.dumps(fund["parameters"]),
            },
        )


def downgrade() -> None:
    symbols = [
        fund["symbol"] for fund in json.loads(FUNDS_FILE.read_text(encoding="utf-8"))["funds"]
    ]
    connection = op.get_bind()
    for table in ("candles", "history_ranges", "simulation_parameters", "instruments"):
        connection.execute(
            sa.text(f"DELETE FROM {table} WHERE symbol = ANY(:symbols)"),  # noqa: S608
            {"symbols": symbols},
        )
