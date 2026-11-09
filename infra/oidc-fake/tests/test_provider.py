"""Le faux fournisseur suit le flux code + PKCE : les tests de Floorlight peuvent s'y fier."""

from urllib.parse import parse_qs, urlparse

import jwt
import pytest
from fastapi.testclient import TestClient

from oidc_fake.provider import ProviderState, create_app, parse_clients, s256

PUBLIC = "http://localhost:9400"
CALLBACK = "https://localhost:5443/api/v1/auth/oidc/test/callback"
VERIFIER = "un-verificateur-assez-long-pour-pkce-0123456789abcdef"


@pytest.fixture
def provider() -> tuple[TestClient, ProviderState]:
    state = ProviderState(
        public_url=PUBLIC,
        internal_url="http://oidc-fake:9400",
        clients=parse_clients(f"floorlight:secret-de-test:{CALLBACK.rsplit('/', 1)[0]}"),
    )
    return TestClient(create_app(state)), state


def approve(client: TestClient, *, verified: bool = True, mode: str = "query") -> str:
    form = {
        "client_id": "floorlight",
        "redirect_uri": CALLBACK,
        "state": "etat-123",
        "code_challenge": s256(VERIFIER),
        "nonce": "nonce-456",
        "response_mode": mode,
        "decision": "accept",
        "email": "joueur@exemple.test",
        "name": "Joueur",
        "email_verified": "true" if verified else "false",
    }
    response = client.post("/authorize", data=form, follow_redirects=False)
    if mode == "form_post":
        return response.text
    query = parse_qs(urlparse(response.headers["location"]).query)
    assert query["state"] == ["etat-123"]
    return query["code"][0]


def exchange(client: TestClient, code: str, verifier: str = VERIFIER) -> dict[str, object]:
    response = client.post(
        "/token",
        data={
            "grant_type": "authorization_code",
            "code": code,
            "redirect_uri": CALLBACK,
            "client_id": "floorlight",
            "client_secret": "secret-de-test",
            "code_verifier": verifier,
        },
    )
    return {"status": response.status_code, **response.json()}


def test_the_rfc_7636_example_hashes_as_published() -> None:
    # RFC 7636, annexe B
    assert (
        s256("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")
        == "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
    )


def test_a_code_with_the_right_verifier_gives_a_signed_identity(
    provider: tuple[TestClient, ProviderState],
) -> None:
    client, state = provider
    answer = exchange(client, approve(client, verified=False))

    assert answer["status"] == 200
    keys = client.get("/jwks").json()["keys"]
    public_key = jwt.PyJWK(keys[0]).key
    claims = jwt.decode(
        str(answer["id_token"]), public_key, algorithms=["RS256"], audience="floorlight"
    )
    assert claims["iss"] == PUBLIC
    assert claims["nonce"] == "nonce-456"
    assert claims["email"] == "joueur@exemple.test"
    assert claims["email_verified"] is False
    assert state.codes == {}


def test_a_wrong_verifier_or_a_second_use_is_refused(
    provider: tuple[TestClient, ProviderState],
) -> None:
    client, _ = provider
    stolen = approve(client)
    assert (
        exchange(client, stolen, verifier="un-autre-verificateur-tout-aussi-long-000000")["status"]
        == 400
    )
    # Un code refusé est consommé : il ne se rejoue pas, même avec le bon vérificateur
    assert exchange(client, stolen)["status"] == 400


def test_an_unknown_return_address_is_refused(provider: tuple[TestClient, ProviderState]) -> None:
    client, _ = provider
    response = client.get(
        "/authorize",
        params={
            "client_id": "floorlight",
            "redirect_uri": "https://ailleurs.test/vol",
            "state": "x",
            "code_challenge": s256(VERIFIER),
        },
    )
    assert response.status_code == 400


def test_the_apple_style_answer_is_a_form_posted_back(
    provider: tuple[TestClient, ProviderState],
) -> None:
    client, _ = provider
    page = approve(client, mode="form_post")
    assert f'action="{CALLBACK}"' in page
    assert 'name="code"' in page
    assert 'name="state" value="etat-123"' in page


def test_the_discovery_points_the_browser_and_the_server_to_their_own_addresses(
    provider: tuple[TestClient, ProviderState],
) -> None:
    client, _ = provider
    discovery = client.get("/.well-known/openid-configuration").json()
    assert discovery["authorization_endpoint"] == f"{PUBLIC}/authorize"
    assert discovery["token_endpoint"] == "http://oidc-fake:9400/token"  # noqa: S105 : une adresse
    assert discovery["code_challenge_methods_supported"] == ["S256"]
