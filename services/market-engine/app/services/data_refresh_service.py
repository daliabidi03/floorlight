"""Relancer une mise à jour (ADM-02, ADR-035) : l'administrateur demande, le processus collecte.

La demande est écrite en base, dans la même transaction que son action d'audit. Les processus de
collecte la lisent entre deux battements de cœur : elle part dans la minute, sans redémarrage.
"""

from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum

from sqlalchemy import Engine, text

from app.services.audit_outbox import Author, record_action

AUDIT_ACTION = "DATA_REFRESH_REQUESTED"
AUDIT_TARGET_TYPE = "DATA_FEED"


class DataFeed(StrEnum):
    NEWS = "NEWS"
    OFFICIAL_DATA = "OFFICIAL_DATA"


@dataclass(frozen=True, slots=True)
class DataRefresh:
    feed: DataFeed
    requested_at: datetime | None
    handled_at: datetime | None


class DataRefreshService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def current(self) -> list[DataRefresh]:
        """Une ligne par mise à jour, demandée ou non."""
        with self.engine.connect() as connection:
            rows = connection.execute(
                text("SELECT feed, requested_at, handled_at FROM data_refreshes")
            ).mappings()
            known = {row["feed"]: row for row in rows}
        return [
            DataRefresh(
                feed,
                known[feed]["requested_at"] if feed in known else None,
                known[feed]["handled_at"] if feed in known else None,
            )
            for feed in DataFeed
        ]

    def request(self, feed: DataFeed, author: Author) -> DataRefresh:
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO data_refreshes (feed, requested_at)
                    VALUES (:feed, :now)
                    ON CONFLICT (feed) DO UPDATE
                    SET requested_at = excluded.requested_at, handled_at = NULL
                    """
                ),
                {"feed": feed.value, "now": author.now},
            )
            record_action(connection, author, AUDIT_ACTION, (AUDIT_TARGET_TYPE, feed.value), {})
        return next(refresh for refresh in self.current() if refresh.feed is feed)

    def take(self, feed: DataFeed, now: datetime) -> bool:
        """Vrai une seule fois par demande : le processus marque la demande prise en charge."""
        with self.engine.begin() as connection:
            taken = connection.execute(
                text(
                    """
                    UPDATE data_refreshes SET handled_at = :now
                    WHERE feed = :feed AND handled_at IS NULL
                    """
                ),
                {"feed": feed.value, "now": now},
            )
        return taken.rowcount > 0
