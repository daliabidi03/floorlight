import hashlib
import hmac
import json
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from cryptography.hazmat.primitives import serialization
from jwt.utils import base64url_encode

from floorlight_auth import AccessTokenVerifier, AccountType, AuthenticationError
from floorlight_auth.testing import (
    SAMPLE_PERMISSIONS,
    SAMPLE_ROLES,
    SAMPLE_USER_ID,
    TokenFactory,
    tamper,
)


@pytest.fixture
def verifier(token_factory: TokenFactory) -> AccessTokenVerifier:
    return token_factory.verifier()


def encode_segment(content: dict[str, Any]) -> str:
    return base64url_encode(json.dumps(content).encode()).decode()


def valid_claims() -> dict[str, Any]:
    """Revendications correctes : seul l'en-tête ou la signature du jeton est en cause."""
    now = datetime.now(UTC)
    return {
        "iss": "floorlight-core-api",
        "aud": "floorlight",
        "sub": str(SAMPLE_USER_ID),
        "roles": ["ADMIN"],
        "permissions": ["user:manage"],
        "accountType": "COLLABORATOR",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=15)).timestamp()),
    }


def test_a_valid_token_describes_the_user(
    token_factory: TokenFactory, verifier: AccessTokenVerifier
) -> None:
    user = verifier.verify(token_factory.issue())

    assert user.user_id == SAMPLE_USER_ID
    assert user.roles == frozenset(SAMPLE_ROLES)
    assert user.permissions == frozenset(SAMPLE_PERMISSIONS)
    assert user.account_type is AccountType.COLLABORATOR


def test_a_clock_skew_of_less_than_30_seconds_is_tolerated(
    token_factory: TokenFactory, verifier: AccessTokenVerifier
) -> None:
    now = datetime.now(UTC)
    issued_slightly_in_the_future = token_factory.issue(issued_at=now + timedelta(seconds=20))
    expired_a_moment_ago = token_factory.issue(issued_at=now - timedelta(minutes=15, seconds=20))

    assert verifier.verify(issued_slightly_in_the_future).user_id == SAMPLE_USER_ID
    assert verifier.verify(expired_a_moment_ago).user_id == SAMPLE_USER_ID


def test_an_expired_token_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier
) -> None:
    expired = token_factory.issue(issued_at=datetime.now(UTC) - timedelta(minutes=20))

    with pytest.raises(AuthenticationError):
        verifier.verify(expired)


@pytest.mark.parametrize("claim", ["iat", "nbf"])
def test_a_token_not_yet_valid_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier, claim: str
) -> None:
    in_five_minutes: dict[str, Any] = {claim: datetime.now(UTC) + timedelta(minutes=5)}

    with pytest.raises(AuthenticationError):
        verifier.verify(token_factory.issue(**in_five_minutes))


def test_a_token_signed_by_another_key_is_refused(verifier: AccessTokenVerifier) -> None:
    impostor = TokenFactory(key_id="test-key")

    with pytest.raises(AuthenticationError):
        verifier.verify(impostor.issue())


def test_a_tampered_token_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier
) -> None:
    promoted = tamper(token_factory.issue(), roles=["ADMIN"], permissions=["user:manage"])

    with pytest.raises(AuthenticationError):
        verifier.verify(promoted)


def test_an_unsigned_token_with_alg_none_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier
) -> None:
    header = {"alg": "none", "typ": "JWT", "kid": token_factory.key_id}
    unsigned = f"{encode_segment(header)}.{encode_segment(valid_claims())}."

    with pytest.raises(AuthenticationError):
        verifier.verify(unsigned)


def test_an_hs256_token_signed_with_the_public_key_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier
) -> None:
    """Attaque par confusion d'algorithme : la clé publique, connue de tous, sert de secret HMAC."""
    public_pem = token_factory.private_key.public_key().public_bytes(
        serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo
    )
    header = {"alg": "HS256", "typ": "JWT", "kid": token_factory.key_id}
    signing_input = f"{encode_segment(header)}.{encode_segment(valid_claims())}"
    signature = hmac.new(public_pem, signing_input.encode(), hashlib.sha256).digest()
    forged = f"{signing_input}.{base64url_encode(signature).decode()}"

    with pytest.raises(AuthenticationError):
        verifier.verify(forged)


@pytest.mark.parametrize(
    "claims",
    [
        {"iss": "un-autre-emetteur"},
        {"aud": "un-autre-public"},
    ],
    ids=["mauvais iss", "mauvais aud"],
)
def test_a_token_meant_for_someone_else_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier, claims: dict[str, Any]
) -> None:
    with pytest.raises(AuthenticationError):
        verifier.verify(token_factory.issue(**claims))


def test_a_token_whose_key_id_is_unknown_is_refused(verifier: AccessTokenVerifier) -> None:
    with pytest.raises(AuthenticationError):
        verifier.verify(TokenFactory(key_id="cle-inconnue").issue())


@pytest.mark.parametrize(
    "claims",
    [
        {"sub": "pas-un-uuid"},
        {"roles": "ADMIN"},
        {"permissions": [1, 2]},
        {"accountType": "PARTNER"},
        {"permissions": None},
        {"exp": None},
    ],
    ids=[
        "sub pas un UUID",
        "roles pas une liste",
        "permissions pas des textes",
        "accountType inconnu",
        "permissions absentes",
        "exp absent",
    ],
)
def test_a_token_with_malformed_claims_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier, claims: dict[str, Any]
) -> None:
    with pytest.raises(AuthenticationError):
        verifier.verify(token_factory.issue(**claims))


@pytest.mark.parametrize("token", ["", "pas-un-jwt", "a.b.c"])
def test_a_string_that_is_not_a_jwt_is_refused(verifier: AccessTokenVerifier, token: str) -> None:
    with pytest.raises(AuthenticationError):
        verifier.verify(token)


def test_a_token_without_key_id_is_refused(
    token_factory: TokenFactory, verifier: AccessTokenVerifier
) -> None:
    _, payload, signature = token_factory.issue().split(".")
    without_kid = encode_segment({"alg": "ES256", "typ": "JWT"})

    with pytest.raises(AuthenticationError):
        verifier.verify(f"{without_kid}.{payload}.{signature}")
