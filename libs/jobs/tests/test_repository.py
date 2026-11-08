from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import Engine

from floorlight_jobs import JobNotFoundError, JobRepository, JobStatus

NOW = datetime(2026, 10, 31, 9, tzinfo=UTC)
OWNER = uuid4()


def test_a_queued_job_is_claimed_once_oldest_first(engine: Engine) -> None:
    jobs = JobRepository(engine)
    first = jobs.enqueue(OWNER, "backtest", {"symbol": "KO"}, NOW)
    jobs.enqueue(OWNER, "backtest", {"symbol": "IBM"}, NOW + timedelta(seconds=1))

    claimed = jobs.claim_next(["backtest"], NOW + timedelta(seconds=2))

    assert claimed is not None
    assert claimed.id == first.id
    assert claimed.status is JobStatus.RUNNING
    assert claimed.parameters == {"symbol": "KO"}
    second = jobs.claim_next(["backtest"], NOW)
    assert second is not None
    assert second.id != first.id
    assert jobs.claim_next(["backtest"], NOW) is None


def test_only_the_worker_kinds_are_claimed(engine: Engine) -> None:
    jobs = JobRepository(engine)
    jobs.enqueue(OWNER, "training", {}, NOW)

    assert jobs.claim_next(["backtest"], NOW) is None


def test_progress_is_bounded_and_beats_the_heart(engine: Engine) -> None:
    jobs = JobRepository(engine)
    job = jobs.enqueue(OWNER, "backtest", {}, NOW)
    jobs.claim_next(["backtest"], NOW)

    later = NOW + timedelta(seconds=30)
    updated = jobs.report_progress(job.id, 140, "Stratégie 2 sur 4", later)

    assert updated.progress == 100
    assert updated.message == "Stratégie 2 sur 4"
    assert updated.heartbeat_at == later


def test_progress_of_a_job_that_is_not_running_is_refused(engine: Engine) -> None:
    jobs = JobRepository(engine)
    job = jobs.enqueue(OWNER, "backtest", {}, NOW)

    with pytest.raises(JobNotFoundError):
        jobs.report_progress(job.id, 10, "x", NOW)


def test_cancelling_a_waiting_job_is_immediate(engine: Engine) -> None:
    jobs = JobRepository(engine)
    job = jobs.enqueue(OWNER, "backtest", {}, NOW)

    cancelled = jobs.request_cancel(job.id, NOW)

    assert cancelled.status is JobStatus.CANCELLED
    assert cancelled.finished_at == NOW
    assert not cancelled.is_cancel_requested
    assert jobs.claim_next(["backtest"], NOW) is None


def test_cancelling_a_running_job_asks_the_worker_to_stop(engine: Engine) -> None:
    jobs = JobRepository(engine)
    job = jobs.enqueue(OWNER, "backtest", {}, NOW)
    jobs.claim_next(["backtest"], NOW)

    asked = jobs.request_cancel(job.id, NOW)

    assert asked.status is JobStatus.RUNNING
    assert asked.is_cancel_requested


def test_a_finished_job_does_not_change_when_cancelled(engine: Engine) -> None:
    jobs = JobRepository(engine)
    job = jobs.enqueue(OWNER, "backtest", {}, NOW)
    jobs.claim_next(["backtest"], NOW)
    result = uuid4()
    jobs.finish(job.id, JobStatus.SUCCEEDED, NOW, message="Terminé", result_id=result)

    unchanged = jobs.request_cancel(job.id, NOW)

    assert unchanged.status is JobStatus.SUCCEEDED
    assert unchanged.progress == 100
    assert unchanged.result_id == result
    assert not unchanged.is_cancel_requested


def test_a_running_job_silent_for_two_minutes_is_interrupted(engine: Engine) -> None:
    jobs = JobRepository(engine)
    silent = jobs.enqueue(OWNER, "backtest", {}, NOW)
    alive = jobs.enqueue(OWNER, "backtest", {}, NOW)
    jobs.claim_next(["backtest"], NOW)
    jobs.claim_next(["backtest"], NOW)
    jobs.report_progress(alive.id, 50, "en cours", NOW + timedelta(minutes=2))

    failed = jobs.fail_stale(NOW + timedelta(minutes=2, seconds=1), timedelta(minutes=2))

    assert [job.id for job in failed] == [silent.id]
    assert failed[0].status is JobStatus.FAILED
    assert failed[0].error is not None
    found = jobs.find(alive.id)
    assert found is not None
    assert found.status is JobStatus.RUNNING


def test_an_unknown_job_is_not_found(engine: Engine) -> None:
    jobs = JobRepository(engine)

    assert jobs.find(uuid4()) is None
    with pytest.raises(JobNotFoundError):
        jobs.request_cancel(uuid4(), NOW)


def test_an_owner_sees_their_latest_jobs_first_and_never_those_of_others(engine: Engine) -> None:
    jobs = JobRepository(engine)
    owner = uuid4()
    oldest = jobs.enqueue(owner, "backtest", {"symbol": "KO"}, NOW)
    newest = jobs.enqueue(owner, "backtest", {"symbol": "IBM"}, NOW + timedelta(minutes=5))
    jobs.enqueue(uuid4(), "backtest", {"symbol": "XOM"}, NOW + timedelta(minutes=9))

    listed = jobs.list_of_owner(owner, limit=10)

    assert [job.id for job in listed] == [newest.id, oldest.id]
    assert [job.id for job in jobs.list_of_owner(owner, limit=1)] == [newest.id]
