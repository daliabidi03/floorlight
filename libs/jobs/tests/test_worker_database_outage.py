"""Base indisponible (EXT-243, D.1) : le worker réessaie avec un délai croissant au lieu de
s'arrêter, ne donne plus signe de vie pendant la panne, puis reprend les jobs quand la base revient.
Le test d'intégration coupe vraiment la base : PostgreSQL refuse toute connexion, puis les accepte
de nouveau."""

import threading
import time
from collections.abc import Callable, Iterator
from uuid import UUID

import pytest
from sqlalchemy import Engine, create_engine, text

from floorlight_jobs import Job, JobRepository, JobStatus, JobWorker, ProgressReporter
from floorlight_jobs.worker import DATABASE_OUTAGE_MESSAGE, MAX_RETRY_SECONDS, retry_delay

from .test_worker import NOW, OWNER, RESULT, RecordedEvents

# Assez pour plusieurs essais pendant la panne, sans rendre le test long
TEST_RETRY_SECONDS = 0.05
WAIT_TIMEOUT_SECONDS = 20.0
POLL_SECONDS = 0.05
FAILED_ATTEMPTS_BEFORE_RECOVERY = 3


def test_the_delay_doubles_from_one_second_up_to_thirty() -> None:
    # Calculé à la main : 1, 2, 4, 8, 16, puis 32 ramené à 30
    assert [retry_delay(attempt) for attempt in range(1, 8)] == [1, 2, 4, 8, 16, 30, 30]
    assert MAX_RETRY_SECONDS == 30


def wait_until(is_met: Callable[[], bool], what: str) -> None:
    deadline = time.monotonic() + WAIT_TIMEOUT_SECONDS
    while not is_met():
        if time.monotonic() > deadline:
            raise AssertionError(f"délai dépassé : {what}")
        time.sleep(POLL_SECONDS)


def found(jobs: JobRepository, job_id: UUID) -> Job:
    job = jobs.find(job_id)
    assert job is not None
    return job


@pytest.fixture
def administration(engine: Engine) -> Iterator[Engine]:
    """Une connexion à la base `postgres` du même serveur, pour fermer et rouvrir la base testée."""
    admin = create_engine(engine.url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    yield admin
    # La base testée rouvre toujours, même si le test échoue, et le pool repart de connexions neuves
    with admin.connect() as connection:
        connection.execute(text(f'ALTER DATABASE "{engine.url.database}" ALLOW_CONNECTIONS true'))
    admin.dispose()
    engine.dispose()


def close_database(admin: Engine, name: str) -> None:
    """Plus aucune connexion acceptée, et les connexions ouvertes sont coupées."""
    with admin.connect() as connection:
        connection.execute(text(f'ALTER DATABASE "{name}" ALLOW_CONNECTIONS false'))
        connection.execute(
            text(
                "SELECT pg_terminate_backend(pid) FROM pg_stat_activity "
                "WHERE datname = :name AND pid <> pg_backend_pid()"
            ),
            {"name": name},
        )


def open_database(admin: Engine, name: str) -> None:
    with admin.connect() as connection:
        connection.execute(text(f'ALTER DATABASE "{name}" ALLOW_CONNECTIONS true'))


def test_the_worker_waits_for_the_database_then_takes_the_waiting_job(
    engine: Engine, administration: Engine
) -> None:
    jobs = JobRepository(engine)
    job = jobs.enqueue(OWNER, "backtest", {}, NOW)
    attempts: list[int] = []
    beats: list[int] = []
    lock = threading.Lock()

    def calculation(_job: Job, progress: ProgressReporter) -> UUID:
        progress.report(50, "Moitié")
        return RESULT

    def retry_seconds(attempt: int) -> float:
        with lock:
            attempts.append(attempt)
        return TEST_RETRY_SECONDS

    def beat() -> None:
        with lock:
            beats.append(1)

    runner = JobWorker(
        jobs,
        RecordedEvents(),
        {"backtest": calculation},
        lambda: NOW,
        beat=beat,
        retry_seconds=retry_seconds,
    )
    stop = threading.Event()
    database_name = str(engine.url.database)
    close_database(administration, database_name)
    # Les connexions du pool coupées sont oubliées : le worker ne peut plus en trouver une vivante
    engine.dispose()
    thread = threading.Thread(target=runner.run_forever, args=(stop, POLL_SECONDS))
    thread.start()
    try:
        wait_until(
            lambda: len(attempts) >= FAILED_ATTEMPTS_BEFORE_RECOVERY,
            "plusieurs essais pendant la panne",
        )
        # Pendant la panne : le worker tourne toujours, mais ne dit plus qu'il est vivant
        assert thread.is_alive()
        with lock:
            assert beats == []
            assert attempts[:FAILED_ATTEMPTS_BEFORE_RECOVERY] == [1, 2, 3]

        open_database(administration, database_name)
        # Les connexions coupées restées dans le pool sont oubliées avant de relire le job
        engine.dispose()

        wait_until(
            lambda: found(jobs, job.id).status is JobStatus.SUCCEEDED,
            "le job en attente pris après le retour de la base",
        )
        with lock:
            assert beats != []
    finally:
        stop.set()
        thread.join(WAIT_TIMEOUT_SECONDS)
    assert not thread.is_alive()
    assert found(jobs, job.id).result_id == RESULT


def test_a_job_cut_by_the_outage_ends_interrupted_once_the_database_is_back(
    engine: Engine, administration: Engine
) -> None:
    jobs = JobRepository(engine)
    job = jobs.enqueue(OWNER, "backtest", {}, NOW)
    database_name = str(engine.url.database)
    attempts: list[int] = []
    calls: list[int] = []
    lock = threading.Lock()

    def calculation(_job: Job, progress: ProgressReporter) -> UUID:
        calls.append(1)
        progress.report(10, "Lecture des cours")
        # La base est coupée en plein calcul : le point d'avancement suivant ne peut plus s'écrire
        close_database(administration, database_name)
        progress.report(50, "Moitié")
        return RESULT

    def retry_seconds(attempt: int) -> float:
        with lock:
            attempts.append(attempt)
        return TEST_RETRY_SECONDS

    runner = JobWorker(
        jobs,
        RecordedEvents(),
        {"backtest": calculation},
        lambda: NOW,
        retry_seconds=retry_seconds,
    )
    stop = threading.Event()
    thread = threading.Thread(target=runner.run_forever, args=(stop, POLL_SECONDS))
    thread.start()
    try:
        wait_until(
            lambda: len(attempts) >= FAILED_ATTEMPTS_BEFORE_RECOVERY,
            "plusieurs essais pendant la panne",
        )
        open_database(administration, database_name)
        # Les connexions coupées restées dans le pool sont oubliées avant de relire le job
        engine.dispose()
        wait_until(
            lambda: found(jobs, job.id).status is JobStatus.FAILED,
            "le job coupé fini dès le retour de la base",
        )
    finally:
        stop.set()
        thread.join(WAIT_TIMEOUT_SECONDS)
    interrupted = found(jobs, job.id)
    assert interrupted.error == DATABASE_OUTAGE_MESSAGE
    assert interrupted.result_id is None
    # Le calcul n'est pas relancé de lui-même : l'utilisateur le relance s'il le veut
    assert calls == [1]
