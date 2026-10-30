"""Vérification des liens officiels (étape 3e, ADR-014 D7) : chaque adresse est demandée une fois,
poliment, et classée.

- `REACHABLE` : la page répond (2xx, après redirections) ;
- `BOT_PROTECTED` : le site refuse les robots (défi Cloudflare, refus Akamai) ; la page existe
  sans doute, mais elle n'a pas pu être vérifiée automatiquement ;
- `DEAD` : la page n'existe plus (404, 410) ou le nom de domaine ne répond plus ;
- `UNREACHABLE` : autre échec (certificat invalide, délai dépassé, erreur du serveur), à revoir.

Un lien mort fait échouer `task links:check` et le contrôle hebdomadaire de la CI.
"""

import logging
import socket
import time
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum

import httpx2

_logger = logging.getLogger(__name__)

DEAD_STATUSES = frozenset({404, 410})
# Réponses d'un pare-feu applicatif qui filtre les robots
BOT_PROTECTION_STATUSES = frozenset({401, 403, 429, 503})
BOT_PROTECTION_MARKERS = (
    "just a moment",
    "attention required",
    "access denied",
    "verifying your browser",
    "cloudflare",
    "akamai",
)
BOT_PROTECTION_HEADERS = ("cf-ray", "cf-mitigated", "akamai-grn", "x-akamai-transformed")
# Une question par seconde : les sites officiels ne sont pas sollicités plus
PAUSE_SECONDS = 1.0
RETRY_PAUSE_SECONDS = 5.0
# Témoins du réseau : deux sites officiels très disponibles. S'ils ne répondent ni l'un ni
# l'autre, c'est le réseau qui manque, pas les liens (constaté : une coupure faisait passer 55
# liens pour morts).
NETWORK_WITNESSES = (
    "https://www.federalreserve.gov/",
    "https://www.ecb.europa.eu/home/html/index.en.html",
)


class NetworkUnavailableError(RuntimeError):
    """Aucun témoin ne répond : la vérification ne dit rien des liens."""


BODY_SAMPLE_CHARACTERS = 4_000


class LinkOutcome(StrEnum):
    REACHABLE = "REACHABLE"
    BOT_PROTECTED = "BOT_PROTECTED"
    DEAD = "DEAD"
    UNREACHABLE = "UNREACHABLE"


@dataclass(frozen=True, slots=True)
class LinkCheck:
    url: str
    outcome: LinkOutcome
    status_code: int | None
    detail: str
    checked_at: datetime


def classify(response: httpx2.Response) -> tuple[LinkOutcome, str]:
    """Le sort d'une réponse HTTP, et ce qui l'a décidé."""
    status = response.status_code
    if 200 <= status < 300:
        return LinkOutcome.REACHABLE, f"HTTP {status}"
    if status in DEAD_STATUSES:
        return LinkOutcome.DEAD, f"HTTP {status}"
    if status in BOT_PROTECTION_STATUSES:
        server = response.headers.get("server", "").lower()
        body = response.text[:BODY_SAMPLE_CHARACTERS].lower()
        if (
            any(header in response.headers for header in BOT_PROTECTION_HEADERS)
            or any(marker in server for marker in ("cloudflare", "akamai"))
            or any(marker in body for marker in BOT_PROTECTION_MARKERS)
        ):
            return LinkOutcome.BOT_PROTECTED, f"HTTP {status}, protection contre les robots"
    return LinkOutcome.UNREACHABLE, f"HTTP {status}"


class LinkChecker:
    """`pause` est remplacée dans les tests."""

    def __init__(
        self,
        client: httpx2.Client,
        now: Callable[[], datetime],
        pause: Callable[[float], None] = time.sleep,
    ) -> None:
        self.client = client
        self.now = now
        self.pause = pause

    def check(self, url: str) -> LinkCheck:
        try:
            response = self._get(url)
        except httpx2.ConnectError as error:
            # Nom de domaine inconnu deux fois de suite : le site n'existe plus à cette adresse
            outcome = LinkOutcome.DEAD if _is_unknown_host(error) else LinkOutcome.UNREACHABLE
            return LinkCheck(url, outcome, None, f"connexion impossible : {error}", self.now())
        except httpx2.HTTPError as error:
            return LinkCheck(
                url, LinkOutcome.UNREACHABLE, None, f"{type(error).__name__} : {error}", self.now()
            )
        outcome, detail = classify(response)
        return LinkCheck(url, outcome, response.status_code, detail, self.now())

    def _get(self, url: str) -> httpx2.Response:
        """Une seconde chance après une panne de résolution du nom : une seule a déjà fait passer
        pour mort un site qui répondait (constaté le 29/10/2026)."""
        try:
            return self.client.get(url)
        except httpx2.ConnectError as error:
            if not _is_unknown_host(error):
                raise
            self.pause(RETRY_PAUSE_SECONDS)
            return self.client.get(url)

    def check_all(
        self, urls: Iterable[str], after_each: Callable[[], None] | None = None
    ) -> list[LinkCheck]:
        """Vérifie chaque adresse, après s'être assuré que le réseau répond ; `after_each` est
        appelé après chaque adresse (le processus `official-data` y signale qu'il est vivant).

        Lève `NetworkUnavailableError` si aucun témoin ne répond : un lien n'est jamais déclaré
        mort à cause d'une coupure du réseau."""
        witnesses = [self.check(url) for url in NETWORK_WITNESSES]
        if all(witness.status_code is None for witness in witnesses):
            raise NetworkUnavailableError(
                "aucun témoin ne répond : " + " ; ".join(w.detail for w in witnesses)
            )
        checks = []
        for index, url in enumerate(urls):
            if index:
                self.pause(PAUSE_SECONDS)
            check = self.check(url)
            if check.outcome is not LinkOutcome.REACHABLE:
                _logger.warning(
                    "lien officiel non vérifié",
                    extra={"url": url, "outcome": check.outcome.value, "detail": check.detail},
                )
            checks.append(check)
            if after_each is not None:
                after_each()
        return checks


def _is_unknown_host(error: BaseException) -> bool:
    """Le nom de domaine ne se résout plus (`socket.gaierror` dans la chaîne des causes)."""
    current: BaseException | None = error
    while current is not None:
        if isinstance(current, socket.gaierror):
            return True
        current = current.__cause__ or current.__context__
    return False
