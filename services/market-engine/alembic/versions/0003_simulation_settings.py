"""Réglages du moteur, paramètres de simulation et courbes des taux (ADM-06, ADR-007 D5).

Révision : 0003
Précédente : 0002
Créée le : 2026-10-27

Paramètres de départ, modifiables ensuite par l'administrateur (tranche 7) :
- volatilités : ordre de grandeur de la volatilité réalisée sur un an (cours journaliers jusqu'au
  27/10/2026, Yahoo Finance), arrondie ; dérive des actions 6 %/an, des devises 0 ;
- volume quotidien moyen : moyenne sur un an des mêmes données (0 pour les devises : pas de
  volume centralisé) ;
- courbes : Nelson-Siegel ajusté par moindres carrés sur le Trésor américain (taux au pair du
  27/10/2026, utilisés comme taux zéro : approximation) et sur la courbe AAA de la BCE (taux zéro
  du 26/10/2026).
"""

from collections.abc import Sequence
from datetime import date

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

EQUITY_JUMPS = {"jumpIntensity": 0.5, "jumpMean": -0.04, "jumpVolatility": 0.06}


def merton(volatility: float, average_daily_volume: int) -> tuple[str, dict[str, float]]:
    parameters = {"drift": 0.06, "volatility": volatility, **EQUITY_JUMPS}
    return "MERTON", {**parameters, "averageDailyVolume": average_daily_volume}


def gbm(volatility: float) -> tuple[str, dict[str, float]]:
    return "GBM", {"drift": 0.0, "volatility": volatility, "averageDailyVolume": 0}


def mean_reverting(
    long_term_price: float, volatility: float, average_daily_volume: int
) -> tuple[str, dict[str, float]]:
    return "MEAN_REVERTING", {
        "meanReversion": 1.0,
        "longTermPrice": long_term_price,
        "volatility": volatility,
        "averageDailyVolume": average_daily_volume,
    }


YIELD_CURVE: tuple[str, dict[str, float]] = ("YIELD_CURVE", {"averageDailyVolume": 0})

PARAMETERS = {
    "KO": merton(0.19, 16_772_377),
    "JPM": merton(0.22, 9_022_652),
    "IBM": merton(0.30, 6_866_631),
    "TTE": merton(0.23, 4_296_280),
    "SAN": merton(0.23, 2_200_851),
    "AIR": merton(0.29, 1_144_175),
    "UST-2028": YIELD_CURVE,
    "UST-2035": YIELD_CURVE,
    "UST-2055": YIELD_CURVE,
    "OAT-2036": YIELD_CURVE,
    "BUND-2035": YIELD_CURVE,
    "CL": mean_reverting(100.15, 0.40, 298_966),
    "NG": mean_reverting(3.063, 0.60, 158_943),
    "GC": mean_reverting(4074.4, 0.25, 175_373),
    "SI": mean_reverting(54.505, 0.40, 60_000),
    "HG": mean_reverting(6.661, 0.25, 80_000),
    "EURUSD": gbm(0.06),
    "GBPUSD": gbm(0.07),
    "USDJPY": gbm(0.09),
    "USDCHF": gbm(0.07),
    "EURGBP": gbm(0.05),
}

YIELD_CURVES = [
    {
        "currency": "USD",
        "curve_date": date(2026, 10, 27),
        "level": 0.053194,
        "slope": -0.011729,
        "curvature": -0.000030,
        "decay_time": 1.8,
        "source": (
            "Trésor des États-Unis, taux au pair du 27/10/2026 (approximation des taux zéro), "
            "ajustement Nelson-Siegel"
        ),
    },
    {
        "currency": "EUR",
        "curve_date": date(2026, 10, 26),
        "level": 0.036304,
        "slope": -0.008217,
        "curvature": 0.010327,
        "decay_time": 10.0,
        "source": (
            "BCE, courbe AAA de la zone euro, taux zéro du 26/10/2026, ajustement Nelson-Siegel"
        ),
    },
]


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE engine_settings (
            id                           smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
            mode                         text NOT NULL DEFAULT 'SIMULATED'
                CHECK (mode IN ('SIMULATED', 'HISTORICAL_REPLAY', 'REAL_DELAYED')),
            tick_interval_ms             integer NOT NULL DEFAULT 1000
                CHECK (tick_interval_ms BETWEEN 250 AND 10000),
            is_session_schedule_enforced boolean NOT NULL DEFAULT true,
            replay_speed                 integer NOT NULL DEFAULT 60
                CHECK (replay_speed BETWEEN 1 AND 1000),
            replay_start_date            date,
            version                      integer NOT NULL DEFAULT 1,
            updated_by                   uuid,
            updated_at                   timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    op.execute("INSERT INTO engine_settings DEFAULT VALUES")
    op.execute(
        """
        CREATE TABLE simulation_parameters (
            symbol     text PRIMARY KEY REFERENCES instruments (symbol),
            model      text NOT NULL
                CHECK (model IN ('GBM', 'MERTON', 'MEAN_REVERTING', 'YIELD_CURVE')),
            parameters jsonb NOT NULL,
            version    integer NOT NULL DEFAULT 1,
            updated_at timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    op.execute(
        """
        CREATE TABLE yield_curves (
            currency   text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
            curve_date date NOT NULL,
            level      double precision NOT NULL,
            slope      double precision NOT NULL,
            curvature  double precision NOT NULL,
            decay_time double precision NOT NULL CHECK (decay_time > 0),
            source     text NOT NULL,
            PRIMARY KEY (currency, curve_date)
        )
        """
    )
    op.execute(
        """
        CREATE TABLE curve_parameters (
            currency             text PRIMARY KEY CHECK (currency ~ '^[A-Z]{3}$'),
            mean_reversion       double precision NOT NULL CHECK (mean_reversion > 0),
            level_volatility     double precision NOT NULL CHECK (level_volatility >= 0),
            slope_volatility     double precision NOT NULL CHECK (slope_volatility >= 0),
            curvature_volatility double precision NOT NULL CHECK (curvature_volatility >= 0),
            updated_at           timestamptz NOT NULL DEFAULT now()
        )
        """
    )
    parameters = sa.table(
        "simulation_parameters",
        sa.column("symbol"),
        sa.column("model"),
        sa.column("parameters", JSONB),
    )
    op.bulk_insert(
        parameters,
        [
            {"symbol": symbol, "model": model, "parameters": values}
            for symbol, (model, values) in PARAMETERS.items()
        ],
    )
    curves = sa.table(
        "yield_curves",
        sa.column("currency"),
        sa.column("curve_date", sa.Date),
        sa.column("level"),
        sa.column("slope"),
        sa.column("curvature"),
        sa.column("decay_time"),
        sa.column("source"),
    )
    op.bulk_insert(curves, YIELD_CURVES)
    dynamics = sa.table(
        "curve_parameters",
        sa.column("currency"),
        sa.column("mean_reversion"),
        sa.column("level_volatility"),
        sa.column("slope_volatility"),
        sa.column("curvature_volatility"),
    )
    op.bulk_insert(
        dynamics,
        [
            {
                "currency": currency,
                "mean_reversion": 0.5,
                "level_volatility": 0.008,
                "slope_volatility": 0.010,
                "curvature_volatility": 0.015,
            }
            for currency in ("USD", "EUR")
        ],
    )


def downgrade() -> None:
    for table in ("curve_parameters", "yield_curves", "simulation_parameters", "engine_settings"):
        op.execute(f"DROP TABLE {table}")
