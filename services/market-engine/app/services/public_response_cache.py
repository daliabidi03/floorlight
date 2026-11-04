"""Les lectures publiques, gardées quelques secondes, partagées par tous les visiteurs (ADR-029 D2).

Une réponse publique ne contient aucune donnée de personne : la même vaut pour tous. Sans ce
cache, chaque page d'accueil ouverte refaisait le résumé, les classements, les places… ; sous la
charge (constaté le 04/11/2026 : parcours réels, poste saturé), ces calculs en Python se mettaient
en file et une simple lecture attendait plus de 5 secondes. L'en-tête `Cache-Control` ne sert
qu'à un navigateur ; ce cache sert à tous, pour la même durée.
"""

import time
from collections.abc import Callable, Hashable
from threading import Lock
from typing import cast

# Au-delà, les réponses expirées sont retirées ; puis, s'il le faut, les plus anciennes
MAX_ENTRIES = 512
# Rien de frais pour cette clé (une réponse peut valoir `None`)
_MISSING = object()


class PublicResponseCache:
    """Une réponse par clé (la route et ses paramètres), gardée `max_age_seconds`. Deux requêtes
    simultanées sur la même clé ne la calculent qu'une fois ; une erreur n'est jamais gardée."""

    def __init__(self, clock: Callable[[], float] = time.monotonic) -> None:
        self._clock = clock
        self._entries: dict[Hashable, tuple[float, object]] = {}
        self._key_locks: dict[Hashable, Lock] = {}
        self._lock = Lock()

    def get_or_compute[T](
        self, key: Hashable, max_age_seconds: float, compute: Callable[[], T]
    ) -> T:
        fresh = self._fresh(key)
        if fresh is not _MISSING:
            # Une clé ne garde que la réponse de sa route : du même type que `compute`
            return cast("T", fresh)
        with self._lock_of(key):
            # Une autre requête l'a peut-être calculée pendant l'attente du verrou
            fresh = self._fresh(key)
            if fresh is not _MISSING:
                return cast("T", fresh)
            value = compute()
            with self._lock:
                self._entries[key] = (self._clock() + max_age_seconds, value)
                self._trim()
            return value

    def _fresh(self, key: Hashable) -> object:
        with self._lock:
            entry = self._entries.get(key)
        if entry is None or entry[0] <= self._clock():
            return _MISSING
        return entry[1]

    def _lock_of(self, key: Hashable) -> Lock:
        with self._lock:
            return self._key_locks.setdefault(key, Lock())

    def _trim(self) -> None:
        if len(self._entries) <= MAX_ENTRIES:
            return
        now = self._clock()
        for key in [key for key, (expires, _) in self._entries.items() if expires <= now]:
            del self._entries[key]
            self._key_locks.pop(key, None)
        oldest = sorted(self._entries, key=lambda key: self._entries[key][0])
        for key in oldest[: max(0, len(self._entries) - MAX_ENTRIES)]:
            del self._entries[key]
            self._key_locks.pop(key, None)
