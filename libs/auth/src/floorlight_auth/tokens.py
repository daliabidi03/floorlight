"""Vérification du jeton d'accès émis par core-api (ADR-002 D3, ADR-005 §1).

Chaque service revérifie le jeton déjà contrôlé par le gateway (défense en profondeur).
"""

import logging
from typing import Any
from uuid import UUID

import jwt

from floorlight_auth.errors import AuthenticationError
from floorlight_auth.signing_keys import SigningKeyProvider
from floorlight_auth.user import AccountType, AuthenticatedUser

_logger = logging.getLogger(__name__)

# Seul algorithme accepté : refuser `none`, HS256… bloque les jetons non signés et l'attaque
# par confusion d'algorithme (un HS256 signé avec la clé publique comme secret).
SIGNATURE_ALGORITHM = "ES256"
DEFAULT_ISSUER = "floorlight-core-api"
DEFAULT_AUDIENCE = "floorlight"
# Écart d'horloge toléré entre core-api et ce service, pour `exp`, `iat` et `nbf`.
CLOCK_SKEW_SECONDS = 30
REQUIRED_CLAIMS = ("sub", "iat", "exp", "iss", "aud", "roles", "permissions", "accountType")


class AccessTokenVerifier:
    """Vérifie signature, algorithme, émetteur, audience et dates d'un jeton d'accès."""

    def __init__(
        self,
        signing_keys: SigningKeyProvider,
        issuer: str = DEFAULT_ISSUER,
        audience: str = DEFAULT_AUDIENCE,
    ) -> None:
        self._signing_keys = signing_keys
        self._issuer = issuer
        self._audience = audience

    def verify(self, token: str) -> AuthenticatedUser:
        """Utilisateur décrit par le jeton.

        Lève AuthenticationError si le jeton est refusé (la raison est journalisée, jamais le
        jeton) et AuthenticationUnavailableError si les clés de core-api sont illisibles.
        """
        try:
            claims = self._decode(token)
            return _user_from_claims(claims)
        except jwt.InvalidTokenError as error:
            _logger.warning("jeton d'accès refusé", extra={"reason": str(error)})
            raise AuthenticationError(str(error)) from error

    def _decode(self, token: str) -> dict[str, Any]:
        key = self._signing_keys.find_signing_key(_read_key_id(token))
        if key is None:
            raise jwt.InvalidTokenError("aucune clé publique de core-api ne porte ce kid")
        return jwt.decode(
            token,
            key,
            algorithms=[SIGNATURE_ALGORITHM],
            issuer=self._issuer,
            audience=self._audience,
            leeway=CLOCK_SKEW_SECONDS,
            options={"require": list(REQUIRED_CLAIMS)},
        )


def _read_key_id(token: str) -> str:
    """Lit l'en-tête (non vérifié) : algorithme imposé et identifiant de la clé de signature."""
    header = jwt.get_unverified_header(token)
    if header.get("alg") != SIGNATURE_ALGORITHM:
        raise jwt.InvalidAlgorithmError(f"algorithme refusé : seul {SIGNATURE_ALGORITHM} est admis")
    key_id = header.get("kid")
    if not isinstance(key_id, str):
        raise jwt.InvalidTokenError("en-tête kid absent")
    return key_id


def _user_from_claims(claims: dict[str, Any]) -> AuthenticatedUser:
    try:
        return AuthenticatedUser(
            user_id=UUID(claims["sub"]),
            roles=_read_codes(claims, "roles"),
            permissions=_read_codes(claims, "permissions"),
            account_type=AccountType(claims["accountType"]),
        )
    except ValueError as error:
        raise jwt.InvalidTokenError("revendication sub ou accountType invalide") from error


def _read_codes(claims: dict[str, Any], name: str) -> frozenset[str]:
    value = claims[name]
    if not isinstance(value, list) or not all(isinstance(code, str) for code in value):
        raise jwt.InvalidTokenError(f"revendication {name} invalide : liste de textes attendue")
    return frozenset(value)
