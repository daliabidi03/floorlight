"""`task data:rebuild-real-candles` : recalcule les bougies journalières réelles touchées par deux
défauts du fil Réel différé (EXT-240, ADR-107 D9). Rejouable : il réécrit les mêmes valeurs.

- `curves` (AUD-05) : les bougies D1 des obligations, série REAL, depuis `--since`, recalculées
  sur les courbes officielles enregistrées, une par jour de courbe, datées de ce jour ; les
  bougies datées d'un autre jour (dimanche, veille) sont retirées : leur prix est celui d'un jour
  de courbe.
- `volumes` (AUD-03) : le volume des bougies D1 série REAL des séances **terminées** depuis
  `--since`, remis au volume journalier publié par Yahoo (`real_volume_reconciliation.py`, aussi
  lancé chaque soir par official-data). Les bougies M1, M5 et H1 gardent le leur : la répartition
  dans la journée ne peut pas être reconstituée (limite écrite dans l'ADR).

Usage : `python -m app.commands.rebuild_real_candles curves|volumes --since 2026-11-02`
"""

import argparse
import logging
import sys
from datetime import UTC, date, datetime
from datetime import time as day_time

from sqlalchemy import text
from sqlalchemy.engine import Engine

from app.core.config import get_settings
from app.core.database import create_database_engine
from app.domain.bond_pricing import FixedRateBond
from app.domain.official_curve import OfficialCurve, bond_clean_price
from app.domain.quote import round_to_tick
from app.services.catalogue_repository import CatalogueRepository
from app.services.real_volume_reconciliation import reconcile_daily_volumes

LOGGER = logging.getLogger(__name__)
CURVE_SOURCE = "COMPUTED_FROM_CURVE"
PRICE_DECIMALS = 6


def _curves_since(engine: Engine, curve: str, since: date) -> list[OfficialCurve]:
    query = text(
        """
        SELECT curve, curve_date, level, slope, curvature, decay_time, retrieved_at
        FROM official_curves WHERE curve = :curve AND curve_date >= :since ORDER BY curve_date
        """
    )
    with engine.connect() as connection:
        rows = connection.execute(query, {"curve": curve, "since": since}).mappings()
        return [
            OfficialCurve(
                curve=row["curve"],
                day=row["curve_date"],
                level=row["level"],
                slope=row["slope"],
                curvature=row["curvature"],
                decay_time=row["decay_time"],
                retrieved_at=row["retrieved_at"],
            )
            for row in rows
        ]


def rebuild_curves(engine: Engine, since: date) -> str:
    catalogue = CatalogueRepository(engine)
    upsert = text(
        """
        INSERT INTO candles (symbol, timeframe, series, open_time, open, high, low, close, volume,
                             source)
        VALUES (:symbol, 'D1', 'REAL', :open_time, :price, :price, :price, :price, 0, :source)
        ON CONFLICT (symbol, timeframe, series, open_time) DO UPDATE SET
            open = EXCLUDED.open, high = EXCLUDED.high, low = EXCLUDED.low,
            close = EXCLUDED.close, volume = 0, source = EXCLUDED.source
        """
    )
    stray = text(
        """
        DELETE FROM candles
        WHERE symbol = :symbol AND timeframe = 'D1' AND series = 'REAL' AND source = :source
          AND open_time >= :since AND NOT (open_time = ANY(:kept))
        """
    )
    written = removed = bonds = 0
    for instrument in catalogue.list_instruments():
        curve_code = instrument.attributes.get("officialCurve")
        if curve_code is None:
            continue
        bond = FixedRateBond.from_attributes(instrument.attributes)
        spread = float(str(instrument.attributes.get("creditSpreadBps", 0)))
        rows = [
            {
                "symbol": instrument.symbol,
                "open_time": datetime.combine(curve.day, day_time(0), tzinfo=UTC),
                "price": round_to_tick(
                    round(bond_clean_price(curve, bond, spread), PRICE_DECIMALS),
                    instrument.tick_size,
                ),
                "source": CURVE_SOURCE,
            }
            for curve in _curves_since(engine, str(curve_code), since)
        ]
        with engine.begin() as connection:
            if rows:
                connection.execute(upsert, rows)
            result = connection.execute(
                stray,
                {
                    "symbol": instrument.symbol,
                    "source": CURVE_SOURCE,
                    "since": datetime.combine(since, day_time(0), tzinfo=UTC),
                    "kept": [row["open_time"] for row in rows],
                },
            )
        bonds += 1
        written += len(rows)
        removed += result.rowcount
    return f"{bonds} obligations : {written} bougies D1 écrites, {removed} mal datées retirées"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("what", choices=("curves", "volumes"))
    parser.add_argument("--since", type=date.fromisoformat, default=date(2026, 11, 2))
    arguments = parser.parse_args()
    logging.basicConfig(level=logging.INFO)
    engine = create_database_engine(get_settings().database_url)
    try:
        if arguments.what == "curves":
            report = rebuild_curves(engine, arguments.since)
        else:
            report = reconcile_daily_volumes(engine, arguments.since, datetime.now(UTC))
    finally:
        engine.dispose()
    sys.stdout.write(report + "\n")


if __name__ == "__main__":
    main()
