"""La boucle d'un worker (ADR-002 D8) : prendre un job, le confier au calcul de son type, publier
chaque étape, finir proprement — réussi, échoué, annulé — et marquer « interrompus » les jobs dont
le worker s'est arrêté. Base indisponible : le worker réessaie avec un délai croissant au lieu de
s'arrêter, et ne donne plus signe de vie tant qu'elle ne répond pas (EXT-243, D.1).
"""

import logging
import threading
from collections.abc import Callable, Mapping
from datetime import datetime, timedelta
from uuid import UUID

from sqlalchemy.exc import InterfaceError, OperationalError

from floorlight_jobs.events import JobEvents
from floorlight_jobs.model import Job, JobStatus
from floorlight_jobs.repository import JobRepository

_logger = logging.getLogger(__name__)

# Un job en cours sans nouvelles depuis 2 minutes : son worker s'est arrêté (ADR-002 D8)
STALE_AFTER = timedelta(minutes=2)
UNEXPECTED_FAILURE_MESSAGE = "Le calcul a échoué à cause d'une erreur interne. Réessayez plus tard."

# Base indisponible (connexion refusée, coupée, serveur arrêté) : erreurs de la connexion, pas d'une
# requête fausse, qui resterait une erreur de programmation
DATABASE_UNAVAILABLE = (OperationalError, InterfaceError)
DATABASE_OUTAGE_MESSAGE = (
    "Le calcul s'est interrompu (base de données indisponible). Vous pouvez le relancer."
)
FIRST_RETRY_SECONDS = 1.0
MAX_RETRY_SECONDS = 30.0


def retry_delay(attempt: int) -> float:
    """Le délai avant le n-ième nouvel essai : 1, 2, 4, 8, 16 s, puis 30 s au plus."""
    return min(FIRST_RETRY_SECONDS * float(2 ** (attempt - 1)), MAX_RETRY_SECONDS)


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
        retry_seconds: Callable[[int], float] = retry_delay,
    ) -> None:
        """`beat` : signe de vie du worker (ex. fichier lu par la vérification de santé de
        Docker), donné après chaque tour de boucle réussi et à chaque point d'avancement d'un
        calcul. `retry_seconds` : le délai avant le n-ième nouvel essai, base indisponible."""
        self.jobs = jobs
        self.events = events
        self.handlers = handlers
        self.clock = clock
        self.beat = beat
        self.retry_seconds = retry_seconds
        # Le job pris quand la base a été coupée : fini « interrompu » dès qu'elle répond de nouveau
        self.interrupted: Job | None = None

    def run_once(self) -> Job | None:
        """Marque les jobs interrompus, puis traite au plus un job ; rend ce job, une fois fini."""
        self._finish_interrupted()
        for stale in self.jobs.fail_stale(self.clock(), STALE_AFTER):
            _logger.warning("job interrompu", extra={"jobId": str(stale.id)})
            self.events.publish(stale)
        job = self.jobs.claim_next(list(self.handlers), self.clock())
        if job is None:
            return None
        self.events.publish(job)
        try:
            finished = self._run(job)
        except DATABASE_UNAVAILABLE:
            # La base coupée pendant le calcul : le job sera fini au premier tour réussi
            self.interrupted = job
            raise
        self.events.publish(finished)
        return finished

    def _finish_interrupted(self) -> None:
        """Le job pris pendant une coupure de la base, s'il est encore en cours : échoué,
        « interrompu », comme un job dont le worker s'est arrêté (il peut être relancé)."""
        job = self.interrupted
        if job is None:
            return
        current = self.jobs.find(job.id)
        if current is not None and current.status is JobStatus.RUNNING:
            failed = self.jobs.finish(
                job.id,
                JobStatus.FAILED,
                self.clock(),
                message="Interrompu",
                error=DATABASE_OUTAGE_MESSAGE,
            )
            self.events.publish(failed)
            _logger.warning(
                "job interrompu par une coupure de la base", extra={"jobId": str(job.id)}
            )
        self.interrupted = None

    def run_forever(self, stop: threading.Event, idle_seconds: float) -> None:
        """Boucle jusqu'à `stop` ; attend `idle_seconds` quand aucun job n'attend. Base
        indisponible : attend un délai croissant, puis réessaie, sans s'arrêter."""
        failures = 0
        while not stop.is_set():
            try:
                job = self.run_once()
            except DATABASE_UNAVAILABLE as unavailable:
                failures += 1
                delay = self.retry_seconds(failures)
                _logger.warning(
                    "base indisponible, nouvel essai",
                    extra={
                        "attempt": failures,
                        "delaySeconds": delay,
                        "error": type(unavailable.orig or unavailable).__name__,
                    },
                )
                stop.wait(delay)
                continue
            if failures > 0:
                _logger.info("base de nouveau disponible", extra={"attempts": failures})
                failures = 0
            # Signe de vie après un tour réussi seulement : base coupée, le contrôle de santé du
            # conteneur le voit (il restait « sain » avec un battement donné avant la base)
            self.beat()
            if job is None:
                stop.wait(idle_seconds)

    def _run(self, job: Job) -> Job:
        reporter = ProgressReporter(job, self.jobs, self.events, self.clock, self.beat)
        try:
            result_id = self.handlers[job.kind](job, reporter)
        except JobCancelledError:
            return self.jobs.finish(job.id, JobStatus.CANCELLED, self.clock(), message="Annulé")
        except DATABASE_UNAVAILABLE:
            # Une coupure de la base n'est pas une erreur du calcul : la boucle attend et réessaie
            raise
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
