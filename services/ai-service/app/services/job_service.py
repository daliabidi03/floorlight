"""Les calculs longs d'ai-service (ADR-002 D8) : relire un job, demander son annulation.

Seul le propriétaire d'un job le voit ; pour tout autre, il n'existe pas (404).
"""

from collections.abc import Callable
from datetime import datetime
from uuid import UUID

from app.services.errors import NotFoundError
from floorlight_jobs import Job, JobRepository

# Mes analyses montre les derniers calculs ; les plus anciens restent dans leurs résultats
MY_JOBS_LIMIT = 50


class JobService:
    def __init__(self, jobs: JobRepository, clock: Callable[[], datetime]) -> None:
        self.jobs = jobs
        self.clock = clock

    def job_of(self, owner_id: UUID, job_id: UUID) -> Job:
        job = self.jobs.find(job_id)
        if job is None or job.owner_id != owner_id:
            raise NotFoundError("JOB_NOT_FOUND", "Aucun calcul de ce nom parmi les vôtres.")
        return job

    def jobs_of(self, owner_id: UUID) -> list[Job]:
        """Mes derniers calculs, du plus récent au plus ancien (Mes analyses, EXT-30)."""
        return self.jobs.list_of_owner(owner_id, MY_JOBS_LIMIT)

    def cancel(self, owner_id: UUID, job_id: UUID) -> Job:
        self.job_of(owner_id, job_id)
        return self.jobs.request_cancel(job_id, self.clock())
