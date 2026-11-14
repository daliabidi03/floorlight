"""Le préparateur d'instantanés (EXT-92, ADR-068) : les réponses que l'accueil demande à chaque
visite sont recalculées à intervalle régulier, avant leur expiration. Un visiteur lit toujours un
instantané prêt, jamais un calcul fait pour lui.
"""

import logging
from collections.abc import Callable, Hashable, Sequence
from dataclasses import dataclass
from threading import Event, Thread

from app.services.public_response_cache import PublicResponseCache

LOGGER = logging.getLogger(__name__)

# Plus court que la fraîcheur des cours (15 s) : l'instantané est refait avant d'expirer
WARM_INTERVAL_SECONDS = 10.0


@dataclass(frozen=True)
class Snapshot:
    """Une réponse préparée : sa clé dans le cache, sa fraîcheur et son calcul."""

    key: Hashable
    max_age_seconds: float
    compute: Callable[[], object]


class SnapshotWarmer:
    """Recalcule chaque instantané tout de suite, puis toutes les `interval_seconds`, dans un fil
    à part. Un instantané qui échoue garde sa dernière valeur ; les autres sont préparés."""

    def __init__(
        self,
        cache: PublicResponseCache,
        snapshots: Sequence[Snapshot],
        interval_seconds: float = WARM_INTERVAL_SECONDS,
    ) -> None:
        self._cache = cache
        self._snapshots = snapshots
        self._interval_seconds = interval_seconds
        self._stop = Event()
        self._thread: Thread | None = None

    def warm_once(self) -> int:
        """Prépare chaque instantané une fois ; rend le nombre de réussites."""
        prepared = 0
        for snapshot in self._snapshots:
            try:
                self._cache.refresh(snapshot.key, snapshot.max_age_seconds, snapshot.compute)
                prepared += 1
            except Exception:
                LOGGER.warning("Instantané non préparé : %s", snapshot.key, exc_info=True)
        return prepared

    def start(self) -> None:
        self._thread = Thread(target=self._run, name="instantanes-accueil", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join(timeout=self._interval_seconds)

    def _run(self) -> None:
        self.warm_once()
        while not self._stop.wait(self._interval_seconds):
            self.warm_once()
