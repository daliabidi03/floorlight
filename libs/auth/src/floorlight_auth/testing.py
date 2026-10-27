"""Outils de test : imitent core-api avec une clé EC P-256 jetable, sans réseau.

Réservés aux tests (de cette bibliothèque et des services) ; la clé générée ici n'est connue
d'aucun environnement réel. Exemple :

    tokens = TokenFactory()
    app.dependency_overrides[get_access_token_verifier] = tokens.verifier
    client.get("/api/v1/risk-lab/access", headers=tokens.authorization_header())
"""

import json
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import jwt
from cryptography.hazmat.primitives.asymmetric import ec
from jwt import PyJWK, PyJWKSet
from jwt.algorithms import ECAlgorithm
from jwt.utils import base64url_decode, base64url_encode

from floorlight_auth.tokens import (
    DEFAULT_AUDIENCE,
    DEFAULT_ISSUER,
    SIGNATURE_ALGORITHM,
    AccessTokenVerifier,
)
from floorlight_auth.user import AccountType

SAMPLE_USER_ID = UUID("8f2c6a9e-3b1d-4c7a-9e5f-1a2b3c4d5e6f")
SAMPLE_ROLES = ("ANALYST",)
SAMPLE_PERMISSIONS = ("market:read", "stress_test:run", "actuarial:use")
SAMPLE_ACCOUNT_TYPE = AccountType.COLLABORATOR
ACCESS_TOKEN_LIFETIME = timedelta(minutes=15)


class StaticKeyProvider:
    """Clés publiques fixées à l'avance (même rôle que le JWKS de core-api)."""

    def __init__(self, public_jwks: list[dict[str, Any]]) -> None:
        self._keys = {key.key_id: key for key in PyJWKSet(public_jwks).keys}

    def find_signing_key(self, key_id: str) -> PyJWK | None:
        return self._keys.get(key_id)


class TokenFactory:
    """Émet des jetons d'accès comme core-api, signés par une clé générée pour le test."""

    def __init__(self, key_id: str = "test-key") -> None:
        self.key_id = key_id
        self.private_key = ec.generate_private_key(ec.SECP256R1())

    def public_jwk(self) -> dict[str, Any]:
        """Clé publique au format JWK, telle que core-api la publie dans son JWKS."""
        jwk = ECAlgorithm.to_jwk(self.private_key.public_key(), as_dict=True)
        return {**jwk, "kid": self.key_id, "use": "sig", "alg": SIGNATURE_ALGORITHM}

    def verifier(self) -> AccessTokenVerifier:
        """Vérificateur qui fait confiance à cette clé seulement."""
        return AccessTokenVerifier(StaticKeyProvider([self.public_jwk()]))

    def issue(
        self,
        issued_at: datetime | None = None,
        lifetime: timedelta = ACCESS_TOKEN_LIFETIME,
        **claims: Any,
    ) -> str:
        """Jeton valide par défaut ; chaque revendication passée en argument remplace la sienne."""
        issued_at = issued_at or datetime.now(UTC)
        payload: dict[str, Any] = {
            "iss": DEFAULT_ISSUER,
            "aud": DEFAULT_AUDIENCE,
            "sub": str(SAMPLE_USER_ID),
            "roles": list(SAMPLE_ROLES),
            "permissions": list(SAMPLE_PERMISSIONS),
            "accountType": SAMPLE_ACCOUNT_TYPE.value,
            "jti": str(uuid4()),
            "iat": issued_at,
            "exp": issued_at + lifetime,
        }
        payload.update(claims)
        return jwt.encode(
            payload, self.private_key, algorithm=SIGNATURE_ALGORITHM, headers={"kid": self.key_id}
        )

    def authorization_header(self, **claims: Any) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.issue(**claims)}"}


def tamper(token: str, **claims: Any) -> str:
    """Modifie des revendications sans re-signer : la signature ne correspond plus au contenu."""
    header, payload, signature = token.split(".")
    altered = {**json.loads(base64url_decode(payload)), **claims}
    altered_payload = base64url_encode(json.dumps(altered).encode()).decode()
    return f"{header}.{altered_payload}.{signature}"
