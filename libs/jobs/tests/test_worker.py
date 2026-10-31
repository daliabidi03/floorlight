import json
import threading
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import Engine

from floorlight_jobs import (
    Job,
    JobFailedError,
    JobHandler,
    JobRepository,
    JobStatus,
    JobWorker,
    ProgressReporter,
    RedisJobEvents,
    job_event,
)
from floorlight_jobs.worker import UNEXPECTED_FAILURE_MESSAGE

NOW = datetime(2026, 10, 31, 9, tzinfo=UTC)
OWNER = uuid4()
RESULT = uuid4()


class RecordedEvents:
    def __init__(self) -> None:
        self.published: list[Job] = []

    def publish(self, job: Job) -> None:
        self.published.append(job)

    def statuses(self) -> list[tuple[str, int]]:
        return [(job.status.value, job.progress) for job in self.published]


def worker(engine: Engine, handler: JobHandler) -> tuple[JobWorker, RecordedEvents]:
    events = RecordedEvents()
    return JobWorker(JobRepository(engine), events, {"backtest": handler}, lambda: NOW), events


def test_a_job_reports_each_step_then_succeeds_with_its_result(engine: Engine) -> None:
    def calculation(job: Job, progress: ProgressReporter) -> UUID:
        progress.report(50, "Moitié")
        return RESULT

    runner, events = worker(engine, calculation)
    JobRepository(engine).enqueue(OWNER, "backtest", {}, NOW)

    finished = runner.run_once()

    assert finished is not None
    assert finished.status is JobStatus.SUCCEEDED
    assert finished.result_id == RESULT
    assert events.statuses() == [("RUNNING", 0), ("RUNNING", 50), ("SUCCEEDED", 100)]


def test_an_expected_failure_is_explained_to_the_user(engine: Engine) -> None:
    def calculation(job: Job, progress: ProgressReporter) -> UUID:
        raise JobFailedError("Historique trop court : 40 jours, 60 au moins.")

    runner, _ = worker(engine, calculation)
    JobRepository(engine).enqueue(OWNER, "backtest", {}, NOW)

    finished = runner.run_once()

    assert finished is not None
    assert finished.status is JobStatus.FAILED
    assert finished.error == "Historique trop court : 40 jours, 60 au moins."


def test_an_unexpected_failure_hides_the_detail_and_the_worker_goes_on(engine: Engine) -> None:
    calls: list[int] = []

    def calculation(job: Job, progress: ProgressReporter) -> UUID:
        calls.append(1)
        if len(calls) == 1:
            raise RuntimeError("division par zéro dans le moteur")
        return RESULT

    runner, _ = worker(engine, calculation)
    jobs = JobRepository(engine)
    jobs.enqueue(OWNER, "backtest", {}, NOW)
    jobs.enqueue(OWNER, "backtest", {}, NOW + timedelta(seconds=1))

    first = runner.run_once()
    second = runner.run_once()

    assert first is not None
    assert first.status is JobStatus.FAILED
    assert first.error == UNEXPECTED_FAILURE_MESSAGE
    assert second is not None
    assert second.status is JobStatus.SUCCEEDED


def test_a_cancel_request_stops_the_calculation_at_its_next_step(engine: Engine) -> None:
    jobs = JobRepository(engine)
    steps: list[int] = []

    def calculation(job: Job, progress: ProgressReporter) -> UUID:
        progress.report(10, "Début")
        steps.append(10)
        jobs.request_cancel(job.id, NOW)
        progress.report(20, "Suite")
        steps.append(20)
        return RESULT

    runner, events = worker(engine, calculation)
    jobs.enqueue(OWNER, "backtest", {}, NOW)

    finished = runner.run_once()

    assert finished is not None
    assert finished.status is JobStatus.CANCELLED
    assert steps == [10]
    assert events.published[-1].status is JobStatus.CANCELLED


def test_the_worker_beats_at_each_loop_and_at_each_step(engine: Engine) -> None:
    beats: list[int] = []

    def calculation(job: Job, progress: ProgressReporter) -> UUID:
        progress.report(30, "Tiers")
        progress.report(60, "Deux tiers")
        stop.set()
        return RESULT

    stop = threading.Event()
    runner = JobWorker(
        JobRepository(engine),
        RecordedEvents(),
        {"backtest": calculation},
        lambda: NOW,
        beat=lambda: beats.append(1),
    )
    JobRepository(engine).enqueue(OWNER, "backtest", {}, NOW)

    runner.run_forever(stop, idle_seconds=0.01)

    # Un tour de boucle et deux points d'avancement
    assert len(beats) == 3


def test_the_event_carries_no_parameters_nor_results() -> None:
    job = Job(
        id=uuid4(),
        owner_id=OWNER,
        kind="backtest",
        status=JobStatus.RUNNING,
        progress=40,
        message="Stratégie 2 sur 5",
        parameters={"capital": "10000"},
        result_id=None,
        error=None,
        is_cancel_requested=False,
        created_at=NOW,
        started_at=NOW,
        heartbeat_at=NOW,
        finished_at=None,
    )

    event = job_event("market-engine", job)

    assert event == {
        "service": "market-engine",
        "jobId": str(job.id),
        "ownerId": str(OWNER),
        "kind": "backtest",
        "status": "RUNNING",
        "progress": 40,
        "message": "Stratégie 2 sur 5",
        "resultId": None,
    }


class RecordedChannel:
    def __init__(self) -> None:
        self.messages: list[tuple[str, str]] = []

    def publish(self, channel: str, message: str) -> object:
        self.messages.append((channel, message))
        return 1


def test_redis_events_publish_the_event_on_jobs_events(engine: Engine) -> None:
    channel = RecordedChannel()
    job = JobRepository(engine).enqueue(OWNER, "backtest", {"capital": "10000"}, NOW)

    RedisJobEvents(channel, "market-engine").publish(job)

    [(name, message)] = channel.messages
    assert name == "jobs.events"
    assert json.loads(message) == job_event("market-engine", job)
