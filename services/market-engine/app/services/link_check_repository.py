"""Résultats de la vérification des liens officiels (table `link_checks`, ADR-014 D7)."""

from collections.abc import Iterable, Sequence
from datetime import datetime

from sqlalchemy import Engine, RowMapping, text

from app.services.link_checker import LinkCheck, LinkOutcome


class LinkCheckRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def save(self, checks: Sequence[LinkCheck]) -> None:
        if not checks:
            return
        with self.engine.begin() as connection:
            connection.execute(
                text(
                    """
                    INSERT INTO link_checks (url, outcome, status_code, detail, checked_at)
                    VALUES (:url, :outcome, :status_code, :detail, :checked_at)
                    ON CONFLICT (url) DO UPDATE SET
                        outcome = EXCLUDED.outcome,
                        status_code = EXCLUDED.status_code,
                        detail = EXCLUDED.detail,
                        checked_at = EXCLUDED.checked_at
                    """
                ),
                [
                    {
                        "url": check.url,
                        "outcome": check.outcome.value,
                        "status_code": check.status_code,
                        "detail": check.detail,
                        "checked_at": check.checked_at,
                    }
                    for check in checks
                ],
            )

    def find_all(self, urls: Iterable[str]) -> dict[str, LinkCheck]:
        """Le dernier relevé de chaque adresse demandée ; absente si jamais vérifiée."""
        wanted = sorted(set(urls))
        if not wanted:
            return {}
        with self.engine.connect() as connection:
            rows = (
                connection.execute(
                    text(
                        "SELECT url, outcome, status_code, detail, checked_at FROM link_checks "
                        "WHERE url = ANY(:urls)"
                    ),
                    {"urls": wanted},
                )
                .mappings()
                .all()
            )
        return {row["url"]: _to_check(row) for row in rows}

    def oldest_check(self) -> datetime | None:
        """Date du relevé le plus ancien : la vérification hebdomadaire se règle sur elle."""
        with self.engine.connect() as connection:
            oldest: datetime | None = connection.execute(
                text("SELECT min(checked_at) FROM link_checks")
            ).scalar_one()
        return oldest


def _to_check(row: RowMapping) -> LinkCheck:
    return LinkCheck(
        url=row["url"],
        outcome=LinkOutcome(row["outcome"]),
        status_code=row["status_code"],
        detail=row["detail"],
        checked_at=row["checked_at"],
    )
