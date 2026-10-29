"""Indicateurs macroéconomiques enregistrés (table `macro_indicators`)."""

from sqlalchemy import Engine, RowMapping, text

from app.domain.macro import RATE_DECIMALS, Frequency, MacroIndicatorKind, MacroObservation, Zone


class MacroRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def latest(self, per_indicator: int) -> list[MacroObservation]:
        """Les `per_indicator` derniers chiffres de chaque zone et indicateur."""
        query = text(
            """
            SELECT zone, kind, frequency, period, value, source
            FROM (
                SELECT *, row_number() OVER (
                    PARTITION BY zone, kind ORDER BY period_end DESC
                ) AS position
                FROM macro_indicators
            ) ranked
            WHERE position <= :count
            ORDER BY zone, kind, period_end DESC
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"count": per_indicator}).mappings().all()
        return [_to_observation(row) for row in rows]

    def latest_of(self, zone: Zone, kind: MacroIndicatorKind) -> MacroObservation | None:
        """Le dernier chiffre d'un indicateur d'une zone ; aucun s'il n'a jamais été publié."""
        query = text(
            """
            SELECT zone, kind, frequency, period, value, source
            FROM macro_indicators
            WHERE zone = :zone AND kind = :kind
            ORDER BY period_end DESC
            LIMIT 1
            """
        )
        with self.engine.connect() as connection:
            row = (
                connection.execute(query, {"zone": zone.value, "kind": kind.value})
                .mappings()
                .first()
            )
        return None if row is None else _to_observation(row)

    def replace(self, observations: list[MacroObservation]) -> None:
        """Remplace, dans une seule transaction, les séries des zones et indicateurs reçus."""
        series = sorted({(o.zone.value, o.kind.value) for o in observations})
        with self.engine.begin() as connection:
            for zone, kind in series:
                connection.execute(
                    text("DELETE FROM macro_indicators WHERE zone = :zone AND kind = :kind"),
                    {"zone": zone, "kind": kind},
                )
            if not observations:
                return
            connection.execute(
                text(
                    """
                    INSERT INTO macro_indicators
                        (zone, kind, frequency, period, period_end, value, source)
                    VALUES (:zone, :kind, :frequency, :period, :period_end, :value, :source)
                    """
                ),
                [
                    {
                        "zone": o.zone.value,
                        "kind": o.kind.value,
                        "frequency": o.frequency.value,
                        "period": o.period,
                        "period_end": o.period_end,
                        "value": round(o.value, RATE_DECIMALS),
                        "source": o.source,
                    }
                    for o in observations
                ],
            )


def _to_observation(row: RowMapping) -> MacroObservation:
    return MacroObservation(
        Zone(row["zone"]),
        MacroIndicatorKind(row["kind"]),
        Frequency(row["frequency"]),
        row["period"],
        float(row["value"]),
        row["source"],
    )
