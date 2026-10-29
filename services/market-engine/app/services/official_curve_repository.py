"""Courbes de taux officielles enregistrées (table `official_curves`, étape 3)."""

from collections.abc import Sequence

from sqlalchemy import Engine, text

from app.domain.official_curve import OfficialCurve

# La courbe du jour et celle de la veille : le prix et sa variation
LATEST_COUNT = 2


class OfficialCurveRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save(self, curves: Sequence[OfficialCurve]) -> None:
        """Enregistre des courbes ; une courbe déjà connue pour ce jour et cette source est
        remplacée (une publication corrigée l'emporte)."""
        if not curves:
            return
        statement = text(
            """
            INSERT INTO official_curves
                (curve, curve_date, level, slope, curvature, decay_time, retrieved_at)
            VALUES (:curve, :day, :level, :slope, :curvature, :decay_time, :retrieved_at)
            ON CONFLICT (curve, curve_date) DO UPDATE SET
                level = EXCLUDED.level, slope = EXCLUDED.slope, curvature = EXCLUDED.curvature,
                decay_time = EXCLUDED.decay_time, retrieved_at = EXCLUDED.retrieved_at
            """
        )
        rows = [
            {
                "curve": curve.curve,
                "day": curve.day,
                "level": curve.level,
                "slope": curve.slope,
                "curvature": curve.curvature,
                "decay_time": curve.decay_time,
                "retrieved_at": curve.retrieved_at,
            }
            for curve in curves
        ]
        with self.engine.begin() as connection:
            connection.execute(statement, rows)

    def latest(self, curve: str, count: int = LATEST_COUNT) -> list[OfficialCurve]:
        """Les `count` courbes les plus récentes de la source, de la plus récente à la plus
        ancienne ; vide si aucune n'est connue."""
        query = text(
            """
            SELECT curve, curve_date, level, slope, curvature, decay_time, retrieved_at
            FROM official_curves WHERE curve = :curve
            ORDER BY curve_date DESC LIMIT :count
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"curve": curve, "count": count}).mappings()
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
