"""Mes derniers calculs, avec leur statut (Mes analyses, EXT-30) : les miens seulement."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from floorlight_jobs import JobRepository

STARTED = datetime(2026, 11, 8, 9, tzinfo=UTC)


def test_my_jobs_come_newest_first_with_their_status_and_only_to_me(
    api: TestClient, database_engine: Engine, authorization: Callable[..., dict[str, str]]
) -> None:
    owner = uuid4()
    jobs = JobRepository(database_engine)
    older = jobs.enqueue(owner, "calcul", {}, STARTED)
    newer = jobs.enqueue(owner, "calcul", {}, STARTED + timedelta(minutes=1))
    jobs.request_cancel(older.id, STARTED + timedelta(minutes=2))
    jobs.enqueue(uuid4(), "calcul", {}, STARTED + timedelta(minutes=3))

    listed = api.get("/api/v1/risk-lab/jobs", headers=authorization(subject=str(owner))).json()

    assert [(job["jobId"], job["status"]) for job in listed] == [
        (str(newer.id), "QUEUED"),
        (str(older.id), "CANCELLED"),
    ]
