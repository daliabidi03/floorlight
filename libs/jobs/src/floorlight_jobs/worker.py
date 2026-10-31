"""La boucle d'un worker (ADR-002 D8) : prendre un job, le confier au calcul de son type, publier
chaque étape, finir proprement — réussi, échoué, annulé — et marquer « interrompus » les jobs dont
le worker s'est arrêté.
"""

import logging
import threading
from collections.abc import Callable, Mapping
from datetime import datetime, timedelta
from uuid import UUID

from floorlight_jobs.events import JobEvents
from floorlight_jobs.model import Job, JobStatus
from floorlight_jobs.repository import JobRepository

_logger = logging.getLogger(__name__)

# Un job en cours sans nouvelles depuis 2 minutes : son worker s'est arrêté (ADR-002 D8)
STALE_AFTER = timedelta(minutes=2)
UNEXPECTED_FAILURE_MESSAGE = "Le calcul a échoué à cause d'une erreur interne. Réessayez plus tard."


class JobCancelledError(Exception):
    """Levée au point d'avancement qui suit une demande d'annulation."""


class JobFailedError(Exception):
    """Échec prévu par le calcul, expliqué à l'utilisateur (ex. historique trop court)."""


class ProgressReporter:
    """Ce que le calcul reçoit pour dire où il en est. Chaque appel sert aussi de battement de
    cœur : un calcul doit en faire au moins un toutes les quelques secondes."""

    def __init__(
        self,
        job: Job,
        jobs: JobRepository,
        events: JobEvents,
        clock: Callable[[], datetime],
        beat: Callable[[], None],
    ) -> None:
        self.job = job
        self.jobs = jobs
        self.events = events
        self.clock = clock
        self.beat = beat

    def report(self, progress: int, message: str) -> None:
        self.beat()
        self.job = self.jobs.report_progress(self.job.id, progress, message, self.clock())
        self.events.publish(self.job)
        if self.job.is_cancel_requested:
            raise JobCancelledError


# Le calcul d'un type de job : il rend l'identifiant du résultat enregistré
JobHandler = Callable[[Job, ProgressReporter], UUID]


class JobWorker:
    def __init__(
        self,
        jobs: JobRepository,
        events: JobEvents,
        handlers: Mapping[str, JobHandler],
        clock: Callable[[], datetime],
        beat: Callable[[], None] = lambda: None,
    ) -> None:
        """`beat` : signe de vie du worker (ex. fichier lu par la vérification de santé de
        Docker), donné à chaque tour de boucle et à chaque point d'avancement d'un calcul."""
        self.jobs = jobs
        self.events = events
        self.handlers = handlers
        self.clock = clock
        self.beat = beat

    def run_once(self) -> Job | None:
        """Marque les jobs interrompus, puis traite au plus un job ; rend ce job, une fois fini."""
        for stale in self.jobs.fail_stale(self.clock(), STALE_AFTER):
            _logger.warning("job interrompu", extra={"jobId": str(stale.id)})
            self.events.publish(stale)
        job = self.jobs.claim_next(list(self.handlers), self.clock())
        if job is None:
            return None
        self.events.publish(job)
        finished = self._run(job)
        self.events.publish(finished)
        return finished

    def run_forever(self, stop: threading.Event, idle_seconds: float) -> None:
        """Boucle jusqu'à `stop` ; attend `idle_seconds` quand aucun job n'attend."""
        while not stop.is_set():
            self.beat()
            if self.run_once() is None:
                stop.wait(idle_seconds)

    def _run(self, job: Job) -> Job:
        reporter = ProgressReporter(job, self.jobs, self.events, self.clock, self.beat)
        try:
            result_id = self.handlers[job.kind](job, reporter)
        except JobCancelledError:
            return self.jobs.finish(job.id, JobStatus.CANCELLED, self.clock(), message="Annulé")
        except JobFailedError as problem:
            return self.jobs.finish(
                job.id, JobStatus.FAILED, self.clock(), message="Échoué", error=str(problem)
            )
        except Exception:
            # Le worker continue avec les jobs suivants ; le détail reste dans les journaux
            _logger.exception("échec inattendu d'un job", extra={"jobId": str(job.id)})
            return self.jobs.finish(
                job.id,
                JobStatus.FAILED,
                self.clock(),
                message="Échoué",
                error=UNEXPECTED_FAILURE_MESSAGE,
            )
        return self.jobs.finish(
            job.id, JobStatus.SUCCEEDED, self.clock(), message="Terminé", result_id=result_id
        )
