"""Les lectures publiques, gardées quelques secondes, partagées par tous les visiteurs (ADR-029 D2).

Une réponse publique ne contient aucune donnée de personne : la même vaut pour tous. Sans ce
cache, chaque page d'accueil ouverte refaisait le résumé, les classements, les places… ; sous la
charge (constaté le 04/11/2026 : parcours réels, poste saturé), ces calculs en Python se mettaient
en file et une simple lecture attendait plus de 5 secondes. L'en-tête `Cache-Control` ne sert
qu'à un navigateur ; ce cache sert à tous, pour la même durée.

Depuis le 13/11/2026 (EXT-92, ADR-068), une réponse expirée n'oblige plus le visiteur suivant à
attendre son calcul : elle est servie telle quelle, avec sa date, et recalculée en arrière-plan. Un
calcul qui échoue ne l'efface pas : la dernière valeur connue reste. Le préparateur de l'accueil
(`SnapshotWarmer`) recalcule les réponses de l'accueil avant même leur expiration.
"""

import logging
import time
from collections.abc import Callable, Hashable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from threading import Lock
from typing import cast

LOGGER = logging.getLogger(__name__)

# Au-delà, les réponses trop anciennes sont retirées ; puis, s'il le faut, les plus anciennes
MAX_ENTRIES = 512
# Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recalculée en direct
STALE_LIMIT_SECONDS = 3_600.0
# Deux recalculs en arrière-plan à la fois au plus : le service reste disponible pour les lectures
BACKGROUND_WORKERS = 2


@dataclass(frozen=True)
class _Entry:
    expires_at: float
    value: object


class PublicResponseCache:
    """Une réponse par clé (la route et ses paramètres), fraîche `max_age_seconds`, puis servie
    encore en attendant son recalcul. Deux requêtes simultanées sur la même clé ne la calculent
    qu'une fois ; une erreur n'est jamais gardée, et n'efface jamais la dernière valeur connue."""

    def __init__(
        self,
        clock: Callable[[], float] = time.monotonic,
        run_in_background: Callable[[Callable[[], None]], object] | None = None,
    ) -> None:
        self._clock = clock
        self._entries: dict[Hashable, _Entry] = {}
        self._key_locks: dict[Hashable, Lock] = {}
        self._refreshing: set[Hashable] = set()
        self._lock = Lock()
        self._executor: ThreadPoolExecutor | None = None
        self._run_in_background = run_in_background or self._submit

    def get_or_compute[T](
        self, key: Hashable, max_age_seconds: float, compute: Callable[[], T]
    ) -> T:
        entry = self._entry(key)
        now = self._clock()
        if entry is not None and entry.expires_at > now:
            # Une clé ne garde que la réponse de sa route : du même type que `compute`
            return cast("T", entry.value)
        if entry is not None and now - entry.expires_at < STALE_LIMIT_SECONDS:
            self._refresh_later(key, max_age_seconds, compute)
            return cast("T", entry.value)
        with self._lock_of(key):
            # Une autre requête l'a peut-être calculée pendant l'attente du verrou
            entry = self._entry(key)
            if entry is not None and entry.expires_at > self._clock():
                return cast("T", entry.value)
            value = compute()
            self._store(key, max_age_seconds, value)
            return value

    def refresh[T](self, key: Hashable, max_age_seconds: float, compute: Callable[[], T]) -> T:
        """Recalcule et garde la réponse d'une clé, fraîche ou non (préparateur, arrière-plan)."""
        with self._lock_of(key):
            value = compute()
            self._store(key, max_age_seconds, value)
            return value

    def close(self) -> None:
        """Arrête les recalculs en arrière-plan (fin du service)."""
        if self._executor is not None:
            self._executor.shutdown(wait=False, cancel_futures=True)

    def _refresh_later[T](
        self, key: Hashable, max_age_seconds: float, compute: Callable[[], T]
    ) -> None:
        with self._lock:
            if key in self._refreshing:
                return
            self._refreshing.add(key)

        def refresh_quietly() -> None:
            try:
                self.refresh(key, max_age_seconds, compute)
            except Exception:
                # La dernière valeur connue reste servie ; l'erreur est dite dans les journaux
                LOGGER.warning("Recalcul en arrière-plan échoué pour %s", key, exc_info=True)
            finally:
                with self._lock:
                    self._refreshing.discard(key)

        self._run_in_background(refresh_quietly)

    def _submit(self, task: Callable[[], None]) -> object:
        with self._lock:
            if self._executor is None:
                self._executor = ThreadPoolExecutor(
                    max_workers=BACKGROUND_WORKERS, thread_name_prefix="cache-public"
                )
            executor = self._executor
        return executor.submit(task)

    def _entry(self, key: Hashable) -> _Entry | None:
        with self._lock:
            return self._entries.get(key)

    def _store(self, key: Hashable, max_age_seconds: float, value: object) -> None:
        with self._lock:
            self._entries[key] = _Entry(self._clock() + max_age_seconds, value)
            self._trim()

    def _lock_of(self, key: Hashable) -> Lock:
        with self._lock:
            return self._key_locks.setdefault(key, Lock())

    def _trim(self) -> None:
        if len(self._entries) <= MAX_ENTRIES:
            return
        now = self._clock()
        too_old = [
            key
            for key, entry in self._entries.items()
            if now - entry.expires_at >= STALE_LIMIT_SECONDS
        ]
        for key in too_old:
            del self._entries[key]
            self._key_locks.pop(key, None)
        oldest = sorted(self._entries, key=lambda key: self._entries[key].expires_at)
        for key in oldest[: max(0, len(self._entries) - MAX_ENTRIES)]:
            del self._entries[key]
            self._key_locks.pop(key, None)
