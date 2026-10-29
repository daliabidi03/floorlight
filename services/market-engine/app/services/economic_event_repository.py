"""Événements du calendrier économique officiel (table `economic_events`, ADR-014 D6)."""

from collections.abc import Sequence
from datetime import date

from sqlalchemy import Engine, RowMapping, text

from app.domain.macro import Zone
from app.services.economic_calendar_sources import EconomicEvent, EventCategory


class EconomicEventRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def replace_source(self, source: str, events: Sequence[EconomicEvent]) -> None:
        """Remplace, dans une seule transaction, tout le calendrier d'une source : une date
        déplacée ou une réunion annulée disparaît avec l'ancien calendrier."""
        with self.engine.begin() as connection:
            connection.execute(
                text("DELETE FROM economic_events WHERE source = :source"), {"source": source}
            )
            if not events:
                return
            connection.execute(
                text(
                    """
                    INSERT INTO economic_events (source, external_id, zone, category, title, day,
                        starts_at, is_tentative)
                    VALUES (:source, :external_id, :zone, :category, :title, :day, :starts_at,
                        :is_tentative)
                    ON CONFLICT (source, external_id) DO NOTHING
                    """
                ),
                [
                    {
                        "source": event.source,
                        "external_id": event.external_id,
                        "zone": event.zone.value,
                        "category": event.category.value,
                        "title": event.title,
                        "day": event.day,
                        "starts_at": event.starts_at,
                        "is_tentative": event.is_tentative,
                    }
                    for event in events
                ],
            )

    def between(self, first_day: date, last_day: date) -> list[EconomicEvent]:
        """Les événements de `first_day` à `last_day` compris, dans l'ordre chronologique ; ceux
        d'un même jour sans heure publiée viennent après ceux qui en ont une."""
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        """
                        SELECT source, external_id, zone, category, title, day, starts_at,
                            is_tentative
                        FROM economic_events
                        WHERE day BETWEEN :first_day AND :last_day
                        ORDER BY day, starts_at NULLS LAST, zone, title
                        """
                    ),
                    {"first_day": first_day, "last_day": last_day},
                )
                .mappings()
                .all()
            )
        return [_to_event(row) for row in rows]


def _to_event(row: RowMapping) -> EconomicEvent:
    return EconomicEvent(
        source=row["source"],
        external_id=row["external_id"],
        zone=Zone(row["zone"]),
        category=EventCategory(row["category"]),
        title=row["title"],
        day=row["day"],
        starts_at=row["starts_at"],
        is_tentative=row["is_tentative"],
    )
