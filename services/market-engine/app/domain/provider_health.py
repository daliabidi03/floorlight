"""Santé du fournisseur de cotations réelles différées (mode Réel différé, ADR-007 D17).

Règles du repli automatique sur le mode Simulé (CLAUDE.md §5) :
- quota atteint (HTTP 429) : repli tout de suite, nouvel essai dans 15 minutes ;
- source indisponible (réseau, erreur du serveur, réponse illisible) : repli après 3 échecs de
  suite, nouvel essai dans 5 minutes ;
- pendant le repli, un seul essai à la fois ; le premier succès rétablit les cotations réelles.

Un instrument qui échoue seul (symbole inconnu du fournisseur) ne déclenche pas le repli : les
succès des autres instruments, interrogés à tour de rôle, remettent le compteur à zéro.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum

MAX_CONSECUTIVE_FAILURES = 3
QUOTA_COOLDOWN = timedelta(minutes=15)
UNAVAILABLE_COOLDOWN = timedelta(minutes=5)


class FallbackReason(StrEnum):
    QUOTA = "QUOTA"
    UNAVAILABLE = "UNAVAILABLE"


@dataclass(slots=True)
class ProviderHealth:
    consecutive_failures: int = 0
    fallback_reason: FallbackReason | None = None
    fallback_since: datetime | None = None
    retry_at: datetime | None = None
    last_success_at: datetime | None = None

    @property
    def is_falling_back(self) -> bool:
        return self.fallback_reason is not None

    def can_ask(self, now: datetime) -> bool:
        """Hors repli, toujours ; pendant le repli, seulement à l'heure du nouvel essai."""
        return self.retry_at is None or now >= self.retry_at

    def record_success(self, now: datetime) -> None:
        self.consecutive_failures = 0
        self.fallback_reason = None
        self.fallback_since = None
        self.retry_at = None
        self.last_success_at = now

    def record_failure(self, reason: FallbackReason, now: datetime) -> None:
        self.consecutive_failures += 1
        if reason is FallbackReason.QUOTA:
            self._fall_back(FallbackReason.QUOTA, now, QUOTA_COOLDOWN)
        elif self.is_falling_back or self.consecutive_failures >= MAX_CONSECUTIVE_FAILURES:
            self._fall_back(FallbackReason.UNAVAILABLE, now, UNAVAILABLE_COOLDOWN)

    def _fall_back(self, reason: FallbackReason, now: datetime, cooldown: timedelta) -> None:
        if self.fallback_since is None:
            self.fallback_since = now
        self.fallback_reason = reason
        self.retry_at = now + cooldown
