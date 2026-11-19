"""« Mes analyses » du service IA en une lecture (NFR-01, ADR-094) : ce que donnent les cinq
lectures séparées, ni plus ni moins, pour moi seul, chaque partie avec sa permission."""

from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlalchemy import Engine

from floorlight_jobs import JobRepository

STARTED = datetime(2026, 11, 8, 9, tzinfo=UTC)
SEPARATE_READS = {
    "predictionAnalyses": "/api/v1/ai/prediction-analyses",
    "agentRuns": "/api/v1/ai/agent-runs",
    "recommendations": "/api/v1/ai/portfolio-recommendations/mine",
    "assetAnalyses": "/api/v1/ai/asset-analyses",
    "jobs": "/api/v1/ai/jobs",
}


def test_my_analyses_give_what_the_five_separate_reads_give(
    api: TestClient, database_engine: Engine, authorization: Callable[..., dict[str, str]]
) -> None:
    owner = uuid4()
    jobs = JobRepository(database_engine)
    mine = jobs.enqueue(owner, "calcul", {}, STARTED)
    jobs.request_cancel(mine.id, STARTED + timedelta(minutes=1))
    jobs.enqueue(uuid4(), "calcul", {}, STARTED + timedelta(minutes=2))

    grouped = api.get("/api/v1/ai/my-analyses", headers=authorization(subject=str(owner))).json()

    assert [job["jobId"] for job in grouped["jobs"]] == [str(mine.id)]
    for part, route in SEPARATE_READS.items():
        assert grouped[part] == api.get(route, headers=authorization(subject=str(owner))).json(), (
            part
        )


def test_without_the_ai_permission_only_my_jobs_are_given(
    api: TestClient, authorization: Callable[..., dict[str, str]]
) -> None:
    grouped = api.get(
        "/api/v1/ai/my-analyses", headers=authorization("strategy:run", subject=str(uuid4()))
    )

    assert grouped.status_code == 200
    assert grouped.json() == {
        "predictionAnalyses": None,
        "agentRuns": None,
        "recommendations": None,
        "assetAnalyses": None,
        "jobs": [],
    }
    assert api.get("/api/v1/ai/my-analyses").status_code == 401
