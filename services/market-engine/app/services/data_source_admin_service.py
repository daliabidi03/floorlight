"""Sources de données citées sous les chiffres (ADM-02, ADR-007 D20).

L'administrateur corrige le nom, le lien et la licence d'une source (règle d'or 6 : toute
source réelle est citée avec sa licence). La date de récupération, elle, vient des imports et
des collectes ; elle n'est jamais saisie à la main.
"""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum

from sqlalchemy import Engine, RowMapping, text

from app.domain.news import is_safe_link
from app.services.audit_outbox import Author, record_action
from app.services.errors import ConflictError, NotFoundError, RuleViolationError

AUDIT_ACTION = "DATA_SOURCE_UPDATED"
AUDIT_TARGET_TYPE = "DATA_SOURCE"
NO_VALUE = "—"
SOURCE_QUERY = """
    SELECT code, name, kind, url, licence, retrieved_at, cadence, version, updated_at
    FROM data_sources
"""
# Au-delà, une source collectée en continu est en retard : deux passages manqués au moins
FRESHNESS_BY_KIND = {
    "RSS": timedelta(hours=2),
    "MACRO": timedelta(days=8),
    "PROVIDER": timedelta(days=4),
}
CALENDAR_FRESHNESS = timedelta(days=2)
# Calendriers relevés chaque jour ; les autres jeux de données sont des imports ponctuels
DAILY_DATASETS = frozenset(
    {
        "BEA_CALENDAR",
        "ECB_CALENDAR",
        "EIA_WPSR",
        "EUROSTAT_CALENDAR",
        "FOMC_CALENDAR",
        "INS_CALENDAR",
        "SNB_CALENDAR",
    }
)
INTERNAL_KINDS = frozenset({"MODEL", "EDITORIAL"})


class SourceState(StrEnum):
    UP_TO_DATE = "UP_TO_DATE"
    LATE = "LATE"
    NEVER = "NEVER"
    IMPORT = "IMPORT"
    INTERNAL = "INTERNAL"


def source_state(code: str, kind: str, retrieved_at: datetime | None, now: datetime) -> SourceState:
    """Où en est une source : un calcul de Floorlight et un import ponctuel n'ont pas de retard."""
    if kind in INTERNAL_KINDS:
        return SourceState.INTERNAL
    window = CALENDAR_FRESHNESS if code in DAILY_DATASETS else FRESHNESS_BY_KIND.get(kind)
    if window is None:
        return SourceState.IMPORT
    if retrieved_at is None:
        return SourceState.NEVER
    return SourceState.LATE if now - retrieved_at > window else SourceState.UP_TO_DATE


@dataclass(frozen=True, slots=True)
class AdminDataSource:
    code: str
    name: str
    kind: str
    url: str | None
    licence: str
    retrieved_at: datetime | None
    cadence: str
    state: SourceState
    version: int
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class SourceChanges:
    name: str
    url: str | None
    licence: str


class DataSourceAdminService:
    def __init__(self, engine: Engine, now: Callable[[], datetime]) -> None:
        self.engine = engine
        self.now = now

    def current(self, last_answers: Mapping[str, datetime] | None = None) -> list[AdminDataSource]:
        """Toutes les sources ; `last_answers` : dernière réponse des fournisseurs en direct, que
        le fil des prix publie sans passer par la base."""
        with self.engine.connect() as connection:
            rows = connection.execute(text(SOURCE_QUERY + " ORDER BY kind, name")).mappings()
            return [_to_source(row, self.now(), last_answers or {}) for row in rows]

    def update(
        self, code: str, changes: SourceChanges, expected_version: int, author: Author
    ) -> AdminDataSource:
        if changes.url is not None and not is_safe_link(changes.url):
            raise RuleViolationError(
                "SOURCE_LINK_NOT_ALLOWED", "Le lien doit commencer par https:// ou http://."
            )
        with self.engine.begin() as connection:
            row = (
                connection.execute(
                    text(SOURCE_QUERY + " WHERE code = :code FOR UPDATE"), {"code": code}
                )
                .mappings()
                .one_or_none()
            )
            if row is None:
                raise NotFoundError(
                    "DATA_SOURCE_NOT_FOUND", f"Aucune source ne porte le code {code}."
                )
            current = _to_source(row, self.now(), {})
            if current.version != expected_version:
                raise ConflictError(
                    "DATA_SOURCE_CHANGED",
                    "La source a été modifiée entre-temps : rechargez la page, puis recommencez.",
                )
            before = {"name": current.name, "url": current.url, "licence": current.licence}
            after = {"name": changes.name, "url": changes.url, "licence": changes.licence}
            details = {
                name: f"{before[name] or NO_VALUE} → {after[name] or NO_VALUE}"
                for name in after
                if before[name] != after[name]
            }
            if details:
                connection.execute(
                    text(
                        """
                        UPDATE data_sources
                        SET name = :name, url = :url, licence = :licence,
                            version = version + 1, updated_by = :user_id, updated_at = :now
                        WHERE code = :code
                        """
                    ),
                    {
                        **after,
                        "user_id": author.user.user_id,
                        "now": author.now,
                        "code": code,
                    },
                )
                record_action(connection, author, AUDIT_ACTION, (AUDIT_TARGET_TYPE, code), details)
        return next(source for source in self.current() if source.code == code)


def _to_source(
    row: RowMapping, now: datetime, last_answers: Mapping[str, datetime]
) -> AdminDataSource:
    retrieved_at = last_answers.get(row["code"], row["retrieved_at"])
    return AdminDataSource(
        code=row["code"],
        name=row["name"],
        kind=row["kind"],
        url=row["url"],
        licence=row["licence"],
        retrieved_at=retrieved_at,
        cadence=row["cadence"],
        state=source_state(row["code"], row["kind"], retrieved_at, now),
        version=row["version"],
        updated_at=row["updated_at"],
    )
