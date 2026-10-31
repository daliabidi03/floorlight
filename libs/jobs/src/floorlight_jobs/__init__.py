"""Calculs longs (ADR-002 D8) : un job est créé par l'API, pris par un worker, suivi en direct.

- `JobRepository` : la table `jobs` du schéma du service (création, prise, progression, fin) ;
- `JobWorker` : la boucle du worker, qui confie chaque job au calcul de son type ;
- `RedisJobEvents` : la progression publiée sur Redis `jobs.events`, relayée par core-api.
"""

from floorlight_jobs.events import JOB_EVENTS_CHANNEL, JobEvents, RedisJobEvents, job_event
from floorlight_jobs.model import Job, JobStatus
from floorlight_jobs.repository import JobNotFoundError, JobRepository
from floorlight_jobs.worker import (
    JobCancelledError,
    JobFailedError,
    JobHandler,
    JobWorker,
    ProgressReporter,
)

__all__ = [
    "JOB_EVENTS_CHANNEL",
    "Job",
    "JobCancelledError",
    "JobEvents",
    "JobFailedError",
    "JobHandler",
    "JobNotFoundError",
    "JobRepository",
    "JobStatus",
    "JobWorker",
    "ProgressReporter",
    "RedisJobEvents",
    "job_event",
]
