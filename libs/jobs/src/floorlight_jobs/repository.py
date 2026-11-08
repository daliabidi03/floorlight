"""La table `jobs` du schéma du service (ADR-002 D8).

Chaque service la crée par sa propre migration (même définition, voir le README). Le rôle
PostgreSQL du service a son schéma pour `search_path` : les requêtes ne le nomment pas.
"""

from datetime import datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Engine,
    MetaData,
    RowMapping,
    SmallInteger,
    String,
    Table,
    Text,
    Update,
    Uuid,
    case,
    or_,
    select,
    update,
)
from sqlalchemy.dialects.postgresql import JSONB, insert

from floorlight_jobs.model import Job, JobStatus

INTERRUPTED_MESSAGE = "Le calcul s'est interrompu (worker arrêté). Vous pouvez le relancer."
PROGRESS_MAX = 100

jobs = Table(
    "jobs",
    MetaData(),
    Column("id", Uuid, primary_key=True),
    Column("owner_id", Uuid, nullable=False),
    Column("kind", String, nullable=False),
    Column("status", String, nullable=False),
    Column("progress", SmallInteger, nullable=False),
    Column("message", Text, nullable=False),
    Column("parameters", JSONB, nullable=False),
    Column("result_id", Uuid),
    Column("error", Text),
    Column("is_cancel_requested", Boolean, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
    Column("started_at", DateTime(timezone=True)),
    Column("heartbeat_at", DateTime(timezone=True)),
    Column("finished_at", DateTime(timezone=True)),
)


class JobNotFoundError(Exception):
    def __init__(self, job_id: UUID) -> None:
        super().__init__(f"job {job_id} introuvable")
        self.job_id = job_id


class JobRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def enqueue(self, owner_id: UUID, kind: str, parameters: dict[str, Any], now: datetime) -> Job:
        statement = (
            insert(jobs)
            .values(
                id=uuid4(),
                owner_id=owner_id,
                kind=kind,
                status=JobStatus.QUEUED.value,
                progress=0,
                message="En attente",
                parameters=parameters,
                is_cancel_requested=False,
                created_at=now,
            )
            .returning(*jobs.c)
        )
        with self.engine.begin() as connection:
            row = connection.execute(statement).mappings().one()
        return _job(row)

    def find(self, job_id: UUID) -> Job | None:
        with self.engine.connect() as connection:
            row = (
                connection.execute(select(jobs).where(jobs.c.id == job_id)).mappings().one_or_none()
            )
        return None if row is None else _job(row)

    def list_of_owner(self, owner_id: UUID, limit: int) -> list[Job]:
        """Les derniers calculs d'un utilisateur, du plus récent au plus ancien (Mes analyses)."""
        statement = (
            select(jobs)
            .where(jobs.c.owner_id == owner_id)
            .order_by(jobs.c.created_at.desc(), jobs.c.id)
            .limit(limit)
        )
        with self.engine.connect() as connection:
            rows = connection.execute(statement).mappings().all()
        return [_job(row) for row in rows]

    def claim_next(self, kinds: list[str], now: datetime) -> Job | None:
        """Le plus ancien job en attente d'un de ces types, pris par un seul worker à la fois :
        `FOR UPDATE SKIP LOCKED` saute les lignes qu'un autre worker est en train de prendre."""
        oldest_waiting = (
            select(jobs.c.id)
            .where(jobs.c.status == JobStatus.QUEUED.value, jobs.c.kind.in_(kinds))
            .order_by(jobs.c.created_at)
            .limit(1)
            .with_for_update(skip_locked=True)
            .scalar_subquery()
        )
        statement = (
            update(jobs)
            .where(jobs.c.id == oldest_waiting)
            .values(
                status=JobStatus.RUNNING.value,
                started_at=now,
                heartbeat_at=now,
                message="Démarrage",
            )
        )
        return self._update_one_or_none(statement)

    def report_progress(self, job_id: UUID, progress: int, message: str, now: datetime) -> Job:
        """Écrit l'avancement et le battement de cœur ; rend le job, dont la demande d'arrêt."""
        statement = (
            update(jobs)
            .where(jobs.c.id == job_id, jobs.c.status == JobStatus.RUNNING.value)
            .values(progress=max(0, min(PROGRESS_MAX, progress)), message=message, heartbeat_at=now)
        )
        return self._update_one(statement, job_id)

    def finish(
        self,
        job_id: UUID,
        status: JobStatus,
        now: datetime,
        *,
        message: str,
        result_id: UUID | None = None,
        error: str | None = None,
    ) -> Job:
        if not status.is_finished:
            raise ValueError(f"{status} n'est pas un état final")
        values: dict[str, Any] = {
            "status": status.value,
            "finished_at": now,
            "message": message,
            "result_id": result_id,
            "error": error,
        }
        if status is JobStatus.SUCCEEDED:
            values["progress"] = PROGRESS_MAX
        statement = update(jobs).where(jobs.c.id == job_id).values(**values)
        return self._update_one(statement, job_id)

    def request_cancel(self, job_id: UUID, now: datetime) -> Job:
        """Un job en attente est annulé tout de suite ; un job en cours, au prochain point
        d'avancement de son calcul ; un job fini ne change plus."""
        is_waiting = jobs.c.status == JobStatus.QUEUED.value
        statement = (
            update(jobs)
            .where(jobs.c.id == job_id)
            .values(
                is_cancel_requested=or_(
                    jobs.c.status == JobStatus.RUNNING.value, jobs.c.is_cancel_requested
                ),
                status=case((is_waiting, JobStatus.CANCELLED.value), else_=jobs.c.status),
                finished_at=case((is_waiting, now), else_=jobs.c.finished_at),
                message=case((is_waiting, "Annulé"), else_=jobs.c.message),
            )
        )
        return self._update_one(statement, job_id)

    def fail_stale(self, now: datetime, silence: timedelta) -> list[Job]:
        """Les jobs en cours sans battement de cœur depuis `silence` : leur worker s'est arrêté."""
        statement = (
            update(jobs)
            .where(jobs.c.status == JobStatus.RUNNING.value, jobs.c.heartbeat_at < now - silence)
            .values(
                status=JobStatus.FAILED.value,
                finished_at=now,
                error=INTERRUPTED_MESSAGE,
                message="Interrompu",
            )
            .returning(*jobs.c)
        )
        with self.engine.begin() as connection:
            rows = connection.execute(statement).mappings().all()
        return [_job(row) for row in rows]

    def _update_one(self, statement: Update, job_id: UUID) -> Job:
        job = self._update_one_or_none(statement)
        if job is None:
            raise JobNotFoundError(job_id)
        return job

    def _update_one_or_none(self, statement: Update) -> Job | None:
        with self.engine.begin() as connection:
            row = connection.execute(statement.returning(*jobs.c)).mappings().one_or_none()
        return None if row is None else _job(row)


def _job(row: RowMapping) -> Job:
    return Job(
        id=row["id"],
        owner_id=row["owner_id"],
        kind=row["kind"],
        status=JobStatus(row["status"]),
        progress=row["progress"],
        message=row["message"],
        parameters=row["parameters"],
        result_id=row["result_id"],
        error=row["error"],
        is_cancel_requested=row["is_cancel_requested"],
        created_at=row["created_at"],
        started_at=row["started_at"],
        heartbeat_at=row["heartbeat_at"],
        finished_at=row["finished_at"],
    )
