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
            SELECT zone, kind, frequency, period, value, source, observed_on, source_updated_on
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
            SELECT zone, kind, frequency, period, value, source, observed_on, source_updated_on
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

    def upsert(self, observations: list[MacroObservation]) -> None:
        """Ajoute ou met à jour des chiffres relevés chaque heure (processus `official-data`) :
        le mois en cours d'un taux lu chaque jour change de valeur et de jour d'observation."""
        if not observations:
            return
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO macro_indicators (zone, kind, frequency, period, period_end, value,
                        source, observed_on, source_updated_on)
                    VALUES (:zone, :kind, :frequency, :period, :period_end, :value, :source,
                        :observed_on, :source_updated_on)
                    ON CONFLICT (zone, kind, period) DO UPDATE SET
                        frequency = EXCLUDED.frequency,
                        period_end = EXCLUDED.period_end,
                        value = EXCLUDED.value,
                        source = EXCLUDED.source,
                        observed_on = EXCLUDED.observed_on,
                        source_updated_on = EXCLUDED.source_updated_on
                    """
                ),
                [_to_row(o) for o in observations],
            )

    def replace(self, observations: list[MacroObservation]) -> None:
        """Remplace, dans une seule transaction, les séries reçues d'une source (import).

        Seuls les chiffres de cette source sont retirés : le mois en cours relevé chaque jour par
        une autre (Fed de New York) reste en place. Un mois clos qu'elle publie aussi prend la
        place du chiffre relevé en cours de mois."""
        series = sorted({(o.zone.value, o.kind.value, o.source) for o in observations})
        with self.engine.begin() as connection:
            for zone, kind, source in series:
                connection.execute(
                    text(
                        "DELETE FROM macro_indicators "
                        "WHERE zone = :zone AND kind = :kind AND source = :source"
                    ),
                    {"zone": zone, "kind": kind, "source": source},
                )
            if not observations:
                return
            connection.execute(
                text(
                    """
                    INSERT INTO macro_indicators (zone, kind, frequency, period, period_end, value,
                        source, observed_on, source_updated_on)
                    VALUES (:zone, :kind, :frequency, :period, :period_end, :value, :source,
                        :observed_on, :source_updated_on)
                    ON CONFLICT (zone, kind, period) DO UPDATE SET
                        frequency = EXCLUDED.frequency,
                        period_end = EXCLUDED.period_end,
                        value = EXCLUDED.value,
                        source = EXCLUDED.source,
                        observed_on = EXCLUDED.observed_on,
                        source_updated_on = EXCLUDED.source_updated_on
                    """
                ),
                [_to_row(o) for o in observations],
            )


def _to_row(observation: MacroObservation) -> dict[str, object]:
    return {
        "zone": observation.zone.value,
        "kind": observation.kind.value,
        "frequency": observation.frequency.value,
        "period": observation.period,
        "period_end": observation.period_end,
        "value": round(observation.value, RATE_DECIMALS),
        "source": observation.source,
        "observed_on": observation.observed_on,
        "source_updated_on": observation.source_updated_on,
    }


def _to_observation(row: RowMapping) -> MacroObservation:
    return MacroObservation(
        Zone(row["zone"]),
        MacroIndicatorKind(row["kind"]),
        Frequency(row["frequency"]),
        row["period"],
        float(row["value"]),
        row["source"],
        observed_on=row["observed_on"],
        source_updated_on=row["source_updated_on"],
    )
