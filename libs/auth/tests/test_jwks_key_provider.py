"""JWKS servi par un vrai serveur HTTP local : récupération, cache, relecture, indisponibilité."""

import json
import socket
import threading
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import pytest
from fastapi.testclient import TestClient

from floorlight_auth import (
    AccessTokenVerifier,
    AuthenticationError,
    AuthenticationUnavailableError,
    JwksKeyProvider,
)
from floorlight_auth.testing import SAMPLE_USER_ID, TokenFactory

from .conftest import ME_PATH, build_app

JWKS_PATH = "/internal/v1/auth/jwks"
# Le serveur de test vérifie souvent s'il doit s'arrêter : la fin de chaque test reste rapide.
SHUTDOWN_POLL_SECONDS = 0.01


class JwksServer(ThreadingHTTPServer):
    """Imite le point JWKS de core-api et compte les lectures."""

    def __init__(self) -> None:
        super().__init__(("127.0.0.1", 0), JwksRequestHandler)
        self.published_keys: list[dict[str, Any]] = []
        self.response_status = 200
        self.raw_body: bytes | None = None
        self.request_count = 0

    @property
    def url(self) -> str:
        return f"http://127.0.0.1:{self.server_address[1]}{JWKS_PATH}"

    def response_body(self) -> bytes:
        if self.raw_body is not None:
            return self.raw_body
        return json.dumps({"keys": self.published_keys}).encode()


class JwksRequestHandler(BaseHTTPRequestHandler):
    server: JwksServer

    def do_GET(self) -> None:
        self.server.request_count += 1
        body = self.server.response_body()
        self.send_response(self.server.response_status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format: str, *args: Any) -> None:
        """Pas de journal sur la sortie d'erreur pendant les tests."""


@pytest.fixture
def jwks_server(token_factory: TokenFactory) -> Iterator[JwksServer]:
    server = JwksServer()
    server.published_keys = [token_factory.public_jwk()]
    thread = threading.Thread(
        target=server.serve_forever, kwargs={"poll_interval": SHUTDOWN_POLL_SECONDS}, daemon=True
    )
    thread.start()
    yield server
    server.shutdown()
    server.server_close()


def closed_port_url() -> str:
    """URL vers un port où personne n'écoute : la connexion est refusée tout de suite."""
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        port = probe.getsockname()[1]
    return f"http://127.0.0.1:{port}{JWKS_PATH}"


def test_the_jwks_is_not_read_before_the_first_request() -> None:
    JwksKeyProvider(closed_port_url())


def test_keys_are_fetched_once_then_served_from_the_cache(
    jwks_server: JwksServer, token_factory: TokenFactory
) -> None:
    verifier = AccessTokenVerifier(JwksKeyProvider(jwks_server.url))

    for _ in range(3):
        assert verifier.verify(token_factory.issue()).user_id == SAMPLE_USER_ID

    assert jwks_server.request_count == 1


def test_an_unknown_key_id_triggers_a_new_reading_of_the_jwks(
    jwks_server: JwksServer, token_factory: TokenFactory
) -> None:
    verifier = AccessTokenVerifier(JwksKeyProvider(jwks_server.url))
    verifier.verify(token_factory.issue())
    rotated = TokenFactory(key_id="cle-2026-11")
    jwks_server.published_keys = [token_factory.public_jwk(), rotated.public_jwk()]

    user = verifier.verify(rotated.issue())

    assert user.user_id == SAMPLE_USER_ID
    assert jwks_server.request_count == 2


def test_unknown_key_ids_cannot_make_the_service_hammer_core_api(
    jwks_server: JwksServer, token_factory: TokenFactory
) -> None:
    verifier = AccessTokenVerifier(JwksKeyProvider(jwks_server.url))
    verifier.verify(token_factory.issue())

    for attempt in range(5):
        with pytest.raises(AuthenticationError):
            verifier.verify(TokenFactory(key_id=f"inventee-{attempt}").issue())

    # Première lecture, puis une seule relecture forcée pendant le délai minimal.
    assert jwks_server.request_count == 2


def test_an_unreachable_jwks_makes_the_check_unavailable(token_factory: TokenFactory) -> None:
    verifier = AccessTokenVerifier(JwksKeyProvider(closed_port_url()))

    with pytest.raises(AuthenticationUnavailableError):
        verifier.verify(token_factory.issue())


@pytest.mark.parametrize(
    ("status", "body"),
    [
        (500, b'{"error": "panne"}'),
        (200, b"<html>pas du JSON</html>"),
        (200, b'{"keys": []}'),
    ],
    ids=["erreur HTTP", "pas du JSON", "aucune clé"],
)
def test_an_unusable_jwks_makes_the_check_unavailable(
    jwks_server: JwksServer, token_factory: TokenFactory, status: int, body: bytes
) -> None:
    jwks_server.response_status = status
    jwks_server.raw_body = body
    verifier = AccessTokenVerifier(JwksKeyProvider(jwks_server.url))

    with pytest.raises(AuthenticationUnavailableError):
        verifier.verify(token_factory.issue())


def test_an_unreachable_jwks_answers_a_503_problem(token_factory: TokenFactory) -> None:
    client = TestClient(build_app(AccessTokenVerifier(JwksKeyProvider(closed_port_url()))))

    response = client.get(ME_PATH, headers=token_factory.authorization_header())

    assert response.status_code == 503
    assert response.headers["content-type"] == "application/problem+json"
    assert response.json() == {
        "type": "about:blank",
        "title": "Authentification indisponible",
        "status": 503,
        "detail": (
            "Impossible de vérifier le jeton d'accès pour le moment. "
            "Réessayez dans quelques instants."
        ),
        "code": "AUTHENTICATION_UNAVAILABLE",
    }


def test_the_service_recovers_once_core_api_publishes_its_keys(
    jwks_server: JwksServer, token_factory: TokenFactory
) -> None:
    jwks_server.response_status = 503
    jwks_server.raw_body = b"{}"
    verifier = AccessTokenVerifier(JwksKeyProvider(jwks_server.url))
    with pytest.raises(AuthenticationUnavailableError):
        verifier.verify(token_factory.issue())

    jwks_server.response_status = 200
    jwks_server.raw_body = None

    assert verifier.verify(token_factory.issue()).user_id == SAMPLE_USER_ID
