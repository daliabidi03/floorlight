"""Progression publiée sur Redis `jobs.events` ; core-api la relaie au propriétaire du job sur
`/user/queue/jobs` (ADR-002 D8). Le message ne porte ni paramètres ni résultats : l'interface
relit le job par l'API, avec les droits de l'utilisateur."""

import json
from typing import Protocol

from floorlight_jobs.model import Job

JOB_EVENTS_CHANNEL = "jobs.events"


class JobEvents(Protocol):
    def publish(self, job: Job) -> None: ...


def job_event(service: str, job: Job) -> dict[str, object]:
    return {
        "service": service,
        "jobId": str(job.id),
        "ownerId": str(job.owner_id),
        "kind": job.kind,
        "status": job.status.value,
        "progress": job.progress,
        "message": job.message,
        "resultId": None if job.result_id is None else str(job.result_id),
    }


class MessagePublisher(Protocol):
    """Ce que le publieur utilise de Redis (`redis.Redis` convient)."""

    def publish(self, channel: str, message: str) -> object: ...


class RedisJobEvents:
    def __init__(self, redis: MessagePublisher, service: str) -> None:
        self.redis = redis
        self.service = service

    def publish(self, job: Job) -> None:
        self.redis.publish(JOB_EVENTS_CHANNEL, json.dumps(job_event(self.service, job)))
