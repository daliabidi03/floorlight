"""Clés publiques qui vérifient la signature des jetons d'accès (ADR-005 §1).

core-api signe chaque jeton avec sa clé privée et publie la clé publique correspondante dans un
JWKS (JSON Web Key Set, RFC 7517). L'en-tête `kid` du jeton désigne la clé à utiliser.
"""

import logging
import threading
import time
from typing import Protocol

from jwt import PyJWK, PyJWKClient
from jwt.exceptions import PyJWKClientError, PyJWKSetError

from floorlight_auth.errors import AuthenticationUnavailableError

_logger = logging.getLogger(__name__)

DEFAULT_JWKS_URL = "http://core-api:8081/internal/v1/auth/jwks"
# core-api lent ne doit pas bloquer longtemps la requête de l'utilisateur.
JWKS_FETCH_TIMEOUT_SECONDS = 3
# Durée pendant laquelle le JWKS lu est réutilisé sans redemander à core-api.
JWKS_CACHE_SECONDS = 300
# Délai minimal entre deux relectures provoquées par un `kid` inconnu : une rafale de jetons
# inventés ne peut pas transformer chaque requête en appel à core-api.
JWKS_REFRESH_COOLDOWN_SECONDS = 10


class SigningKeyProvider(Protocol):
    """Source des clés publiques ; permet d'injecter des clés fixes dans les tests."""

    def find_signing_key(self, key_id: str) -> PyJWK | None:
        """Clé qui porte ce `kid`, ou None si aucune.

        Lève AuthenticationUnavailableError si les clés ne peuvent pas être lues.
        """
        ...


class JwksKeyProvider:
    """Clés publiques lues dans le JWKS de core-api, gardées en cache.

    Le JWKS est lu à la première vérification, pas au démarrage : le service démarre même si
    core-api n'est pas encore prêt. Un `kid` inconnu provoque une relecture (rotation de clé).
    """

    def __init__(
        self, jwks_url: str, refresh_cooldown_seconds: float = JWKS_REFRESH_COOLDOWN_SECONDS
    ) -> None:
        self._client = PyJWKClient(
            jwks_url, lifespan=JWKS_CACHE_SECONDS, timeout=JWKS_FETCH_TIMEOUT_SECONDS
        )
        self._refresh_cooldown_seconds = refresh_cooldown_seconds
        self._last_forced_refresh: float | None = None
        self._lock = threading.Lock()

    def find_signing_key(self, key_id: str) -> PyJWK | None:
        with self._lock:
            key = self._find_key(key_id, refresh=False)
            if key is None and self._can_force_refresh():
                self._last_forced_refresh = time.monotonic()
                key = self._find_key(key_id, refresh=True)
            return key

    def _can_force_refresh(self) -> bool:
        if self._last_forced_refresh is None:
            return True
        elapsed = time.monotonic() - self._last_forced_refresh
        return elapsed >= self._refresh_cooldown_seconds

    def _find_key(self, key_id: str, refresh: bool) -> PyJWK | None:
        try:
            signing_keys = self._client.get_signing_keys(refresh=refresh)
        # Injoignable, réponse HTTP en erreur, contenu qui n'est pas un JWKS ou pas du JSON.
        except (PyJWKClientError, PyJWKSetError, OSError, ValueError) as error:
            _logger.warning(
                "JWKS de core-api injoignable ou illisible", extra={"error": type(error).__name__}
            )
            raise AuthenticationUnavailableError("JWKS injoignable ou illisible") from error
        return PyJWKClient.match_kid(signing_keys, key_id)
