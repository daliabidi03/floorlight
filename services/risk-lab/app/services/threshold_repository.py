"""Les seuils réglés par l'administrateur (table `stress_thresholds`, ST-MDL-04)."""

from dataclasses import replace
from datetime import datetime
from uuid import UUID

from sqlalchemy import Connection, Engine, text

from app.domain.bank_panel import IndicatorCode
from app.domain.stress_outcome import DEFAULT_THRESHOLDS, Threshold


class ThresholdRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def changed_at(self) -> dict[IndicatorCode, datetime]:
        """Les seuils déjà réglés, et quand : les autres gardent leur valeur par défaut."""
        with self.engine.connect() as connection:
            rows = connection.execute(text("SELECT code, updated_at FROM stress_thresholds")).all()
        return {IndicatorCode(code): at for code, at in rows}

    def current(self) -> dict[IndicatorCode, Threshold]:
        """Tous les seuils, dans l'ordre des indicateurs, réglages appliqués."""
        with self.engine.connect() as connection:
            rows = connection.execute(text("SELECT code, orange, red FROM stress_thresholds")).all()
        chosen = {IndicatorCode(code): (orange, red) for code, orange, red in rows}
        return {
            code: replace(threshold, orange=chosen[code][0], red=chosen[code][1])
            if code in chosen
            else threshold
            for code, threshold in DEFAULT_THRESHOLDS.items()
        }

    def save(
        self,
        connection: Connection,
        code: IndicatorCode,
        threshold: Threshold,
        author_id: UUID,
        at: datetime,
    ) -> None:
        connection.execute(
            text(
                """
                INSERT INTO stress_thresholds (code, orange, red, updated_by, updated_at)
                VALUES (:code, :orange, :red, :author_id, :at)
                ON CONFLICT (code) DO UPDATE
                SET orange = :orange, red = :red, updated_by = :author_id, updated_at = :at
                """
            ),
            {
                "code": code.value,
                "orange": threshold.orange,
                "red": threshold.red,
                "author_id": author_id,
                "at": at,
            },
        )
