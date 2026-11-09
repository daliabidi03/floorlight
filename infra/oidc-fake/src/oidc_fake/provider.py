"""Faux fournisseur OpenID Connect (EXT-50, ADR-051) : flux code + PKCE, sans vraie identité.

La page de connexion demande l'adresse, le nom et si l'adresse est vérifiée : les tests choisissent
ainsi chaque cas (adresse vérifiée ou non, refus). Le code est à usage unique, valable 60 secondes,
et n'est échangé que contre le bon `code_verifier` (S256), pour le bon client et la bonne adresse
de retour. Le jeton d'identité est signé en RS256 par une clé tirée au démarrage.

Deux adresses : `public_url` (ce que voit le navigateur : émetteur et page de connexion) et
`internal_url` (ce qu'appelle core-api sur le réseau Docker : jetons et clés).
"""

import base64
import hashlib
import hmac
import html
import secrets
import time
from dataclasses import dataclass, field
from typing import Annotated, Any
from urllib.parse import urlencode

import jwt
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI, Form, HTTPException, Query
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response
from jwt.algorithms import RSAAlgorithm

CODE_LIFETIME_SECONDS = 60
ID_TOKEN_LIFETIME_SECONDS = 300
KEY_ID = "oidc-fake-1"
RSA_KEY_BITS = 2048
RSA_PUBLIC_EXPONENT = 65537


@dataclass(frozen=True, slots=True)
class Client:
    client_id: str
    client_secret: str
    redirect_prefix: str


@dataclass(frozen=True, slots=True)
class PendingCode:
    client_id: str
    redirect_uri: str
    code_challenge: str
    nonce: str | None
    claims: dict[str, Any]
    expires_at: float


@dataclass
class ProviderState:
    public_url: str
    internal_url: str
    clients: dict[str, Client]
    codes: dict[str, PendingCode] = field(default_factory=dict)
    private_key: rsa.RSAPrivateKey = field(
        default_factory=lambda: rsa.generate_private_key(RSA_PUBLIC_EXPONENT, RSA_KEY_BITS)
    )


def parse_clients(text: str) -> dict[str, Client]:
    """`id:secret:préfixe-de-retour`, séparés par des virgules (variable FAKE_OIDC_CLIENTS)."""
    clients: dict[str, Client] = {}
    for entry in filter(None, (item.strip() for item in text.split(","))):
        client_id, client_secret, redirect_prefix = entry.split(":", 2)
        clients[client_id] = Client(client_id, client_secret, redirect_prefix)
    return clients


def s256(verifier: str) -> str:
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    return base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")


def _login_page(params: dict[str, str]) -> str:
    hidden = "".join(
        f'<input type="hidden" name="{html.escape(name)}" value="{html.escape(value)}">'
        for name, value in params.items()
    )
    return f"""<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<link rel="icon" href="data:,"><title>Fournisseur OIDC de test</title>
<meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family: sans-serif; max-width: 28rem; margin: 3rem auto; line-height: 1.5">
<h1>Fournisseur OIDC de test</h1>
<p>Aucune vraie identité : ce fournisseur sert aux tests et au développement de Floorlight.</p>
<form method="post" action="/authorize">{hidden}
<p><label>Adresse e-mail<br><input name="email" type="email" required></label></p>
<p><label>Nom affiché<br><input name="name" value="Joueur de test"></label></p>
<p><label><input name="email_verified" type="checkbox" value="true" checked>
Adresse vérifiée par le fournisseur</label></p>
<p><button name="decision" value="accept">Se connecter</button>
<button name="decision" value="refuse">Refuser</button></p>
</form></body></html>"""


def _form_post(redirect_uri: str, values: dict[str, str]) -> str:
    fields = "".join(
        f'<input type="hidden" name="{html.escape(name)}" value="{html.escape(value)}">'
        for name, value in values.items()
    )
    return f"""<!doctype html><html lang="fr"><head><meta charset="utf-8">
<link rel="icon" href="data:,"><title>Retour</title>
</head><body onload="document.forms[0].submit()">
<form method="post" action="{html.escape(redirect_uri)}">{fields}
<noscript><button>Continuer</button></noscript></form></body></html>"""


def create_app(state: ProviderState) -> FastAPI:
    app = FastAPI(title="Fournisseur OIDC de test", docs_url=None, redoc_url=None)

    def client_of(client_id: str, redirect_uri: str) -> Client:
        client = state.clients.get(client_id)
        if client is None or not redirect_uri.startswith(client.redirect_prefix):
            raise HTTPException(400, "client ou adresse de retour inconnus")
        return client

    @app.get("/.well-known/openid-configuration")
    def discovery() -> dict[str, object]:
        return {
            "issuer": state.public_url,
            "authorization_endpoint": f"{state.public_url}/authorize",
            "token_endpoint": f"{state.internal_url}/token",
            "jwks_uri": f"{state.internal_url}/jwks",
            "response_types_supported": ["code"],
            "response_modes_supported": ["query", "form_post"],
            "subject_types_supported": ["public"],
            "id_token_signing_alg_values_supported": ["RS256"],
            "code_challenge_methods_supported": ["S256"],
            "scopes_supported": ["openid", "email", "profile"],
        }

    @app.get("/jwks")
    def jwks() -> dict[str, object]:
        key: dict[str, object] = RSAAlgorithm.to_jwk(state.private_key.public_key(), as_dict=True)
        return {"keys": [{**key, "kid": KEY_ID, "use": "sig", "alg": "RS256"}]}

    @app.get("/authorize", response_class=HTMLResponse)
    def authorize_page(
        client_id: str,
        redirect_uri: str,
        state_value: Annotated[str, Query(alias="state")],
        code_challenge: str,
        response_type: str = "code",
        code_challenge_method: str = "S256",
        nonce: str = "",
        response_mode: str = "query",
        scope: str = "openid",
    ) -> HTMLResponse:
        client_of(client_id, redirect_uri)
        if response_type != "code" or code_challenge_method != "S256" or "openid" not in scope:
            raise HTTPException(400, "seul le flux code + PKCE (S256) est accepté")
        params = {
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "state": state_value,
            "code_challenge": code_challenge,
            "nonce": nonce,
            "response_mode": response_mode,
        }
        return HTMLResponse(_login_page(params))

    @app.post("/authorize")
    def authorize(
        client_id: Annotated[str, Form()],
        redirect_uri: Annotated[str, Form()],
        state_value: Annotated[str, Form(alias="state")],
        code_challenge: Annotated[str, Form()],
        decision: Annotated[str, Form()],
        email: Annotated[str, Form()] = "",
        name: Annotated[str, Form()] = "",
        nonce: Annotated[str, Form()] = "",
        response_mode: Annotated[str, Form()] = "query",
        email_verified: Annotated[str, Form()] = "false",
    ) -> Response:
        client_of(client_id, redirect_uri)
        if decision != "accept":
            values = {"error": "access_denied", "state": state_value}
        else:
            code = secrets.token_urlsafe(32)
            state.codes[code] = PendingCode(
                client_id=client_id,
                redirect_uri=redirect_uri,
                code_challenge=code_challenge,
                nonce=nonce or None,
                claims={
                    "sub": hashlib.sha256(email.lower().encode()).hexdigest()[:24],
                    "email": email,
                    "email_verified": email_verified == "true",
                    "name": name or email,
                },
                expires_at=time.time() + CODE_LIFETIME_SECONDS,
            )
            values = {"code": code, "state": state_value}
        if response_mode == "form_post":
            return HTMLResponse(_form_post(redirect_uri, values))
        separator = "&" if "?" in redirect_uri else "?"
        return RedirectResponse(f"{redirect_uri}{separator}{urlencode(values)}", status_code=302)

    @app.post("/token")
    def token(
        grant_type: Annotated[str, Form()],
        code: Annotated[str, Form()],
        redirect_uri: Annotated[str, Form()],
        client_id: Annotated[str, Form()],
        code_verifier: Annotated[str, Form()],
        client_secret: Annotated[str, Form()] = "",
    ) -> JSONResponse:
        pending = state.codes.pop(code, None)
        client = state.clients.get(client_id)
        is_valid = (
            grant_type == "authorization_code"
            and pending is not None
            and client is not None
            and hmac.compare_digest(client.client_secret, client_secret)
            and pending.client_id == client_id
            and pending.redirect_uri == redirect_uri
            and pending.expires_at >= time.time()
            and hmac.compare_digest(pending.code_challenge, s256(code_verifier))
        )
        if not is_valid or pending is None:
            return JSONResponse({"error": "invalid_grant"}, status_code=400)
        now = int(time.time())
        claims = {
            **pending.claims,
            "iss": state.public_url,
            "aud": client_id,
            "iat": now,
            "exp": now + ID_TOKEN_LIFETIME_SECONDS,
        }
        if pending.nonce is not None:
            claims["nonce"] = pending.nonce
        id_token = jwt.encode(claims, state.private_key, algorithm="RS256", headers={"kid": KEY_ID})
        return JSONResponse(
            {
                "access_token": secrets.token_urlsafe(24),
                "token_type": "Bearer",
                "expires_in": ID_TOKEN_LIFETIME_SECONDS,
                "id_token": id_token,
            }
        )

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "UP"}

    return app
