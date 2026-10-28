"""Sources de données citées sous les chiffres (ADM-02, ADR-007 D20).

L'administrateur corrige le nom, le lien et la licence d'une source (règle d'or 6 : toute
source réelle est citée avec sa licence). La date de récupération, elle, vient des imports et
des collectes ; elle n'est jamais saisie à la main.
"""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import Engine, RowMapping, text

from app.domain.news import is_safe_link
from app.services.audit_outbox import Author, record_action
from app.services.errors import ConflictError, NotFoundError, RuleViolationError

AUDIT_ACTION = "DATA_SOURCE_UPDATED"
AUDIT_TARGET_TYPE = "DATA_SOURCE"
NO_VALUE = "—"
SOURCE_QUERY = """
    SELECT code, name, kind, url, licence, retrieved_at, version, updated_at
    FROM data_sources
"""


@dataclass(frozen=True, slots=True)
class AdminDataSource:
    code: str
    name: str
    kind: str
    url: str | None
    licence: str
    retrieved_at: datetime | None
    version: int
    updated_at: datetime


@dataclass(frozen=True, slots=True)
class SourceChanges:
    name: str
    url: str | None
    licence: str


class DataSourceAdminService:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def current(self) -> list[AdminDataSource]:
        with self.engine.connect() as connection:
            rows = connection.execute(text(SOURCE_QUERY + " ORDER BY kind, name")).mappings()
            return [_to_source(row) for row in rows]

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
            current = _to_source(row)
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


def _to_source(row: RowMapping) -> AdminDataSource:
    return AdminDataSource(
        code=row["code"],
        name=row["name"],
        kind=row["kind"],
        url=row["url"],
        licence=row["licence"],
        retrieved_at=row["retrieved_at"],
        version=row["version"],
        updated_at=row["updated_at"],
    )
