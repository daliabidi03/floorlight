"""Le mot de passe des comptes de démonstration, changé par l'API (EXT-240, ADR-107 D7, AUD-02).

Lancé par `task env:rotate` dans le conteneur market-engine (comme seed_story.py), avec
OLD_DEMO_ACCOUNTS_PASSWORD (la valeur d'exemple publiée) et DEMO_ACCOUNTS_PASSWORD (la nouvelle).
Changer `.env` ne change pas un mot de passe déjà haché en base : chaque compte de `task seed`
change le sien par PUT /api/v1/me/password, comme le ferait son titulaire. Seuls des noms sortent.

Les 200 clients synthétiques (ADR-017) partagent un seul hachage : le premier le change par l'API,
son identifiant sort en dernière ligne (FIRST_CLIENT_ID=…), et le script shell recopie ensuite son
hachage sur ceux qui ont encore l'ancien (copy_synthetic_password_hash.sql).
"""

import json
import os
import sys
import urllib.error
import urllib.request

GATEWAY_URL = os.environ.get("STORY_GATEWAY_URL", "http://gateway:8080")
REQUEST_TIMEOUT_SECONDS = 60
SEED_ACCOUNTS = (
    "admin@floorlight.test",
    "instructeur@floorlight.test",
    "analyste@floorlight.test",
    "trader@floorlight.test",
    "debutant@floorlight.test",
    "concurrent1@floorlight.test",
    "concurrent2@floorlight.test",
    "concurrent3@floorlight.test",
)
# Le premier client synthétique de la première cohorte (DemoClientPlan) : il porte le hachage commun
FIRST_SYNTHETIC_CLIENT = "demo-c1-001@clients.floorlight.test"
HTTP_UNAUTHORIZED = 401


class PasswordChangeError(Exception):
    """Un compte n'a pas pu changer son mot de passe."""


def call(method: str, path: str, body: object, token: str | None = None) -> dict:
    headers = {"Content-Type": "application/json"}
    if token is not None:
        headers["Authorization"] = f"Bearer {token}"
    data = None if body is None else json.dumps(body).encode()
    request = urllib.request.Request(
        f"{GATEWAY_URL}{path}", data=data, headers=headers, method=method
    )
    with urllib.request.urlopen(request, timeout=REQUEST_TIMEOUT_SECONDS) as response:  # noqa: S310
        content = response.read()
    return json.loads(content) if content else {}


def change(email: str, old: str, new: str) -> tuple[str, str]:
    """« changé » ou « déjà changé » (le nouveau mot de passe ouvre déjà le compte), et l'id."""
    try:
        token = call("POST", "/api/v1/auth/login", {"email": email, "password": old})["accessToken"]
    except urllib.error.HTTPError as error:
        if error.code != HTTP_UNAUTHORIZED:
            raise PasswordChangeError(f"{email} : connexion {error.code}") from error
        try:
            token = call("POST", "/api/v1/auth/login", {"email": email, "password": new})[
                "accessToken"
            ]
        except urllib.error.HTTPError as again:
            raise PasswordChangeError(
                f"{email} : ni l'ancien ni le nouveau mot de passe"
            ) from again
        return "déjà changé", call("GET", "/api/v1/me", None, token)["id"]
    call("PUT", "/api/v1/me/password", {"currentPassword": old, "newPassword": new}, token)
    fresh = call("POST", "/api/v1/auth/login", {"email": email, "password": new})["accessToken"]
    return "changé", call("GET", "/api/v1/me", None, fresh)["id"]


def main() -> int:
    old = os.environ.get("OLD_DEMO_ACCOUNTS_PASSWORD", "")
    new = os.environ.get("DEMO_ACCOUNTS_PASSWORD", "")
    if not old or not new or old == new:
        print("Ancien et nouveau mot de passe des comptes de démonstration attendus, différents.")
        return 1
    try:
        for email in SEED_ACCOUNTS:
            print(f"{email.split('@')[0]} : {change(email, old, new)[0]}", flush=True)
        outcome, first_client_id = change(FIRST_SYNTHETIC_CLIENT, old, new)
    except PasswordChangeError as error:
        print(f"Changement incomplet : {error}")
        return 1
    print(f"{FIRST_SYNTHETIC_CLIENT.split('@')[0]} : {outcome}")
    print(f"FIRST_CLIENT_ID={first_client_id}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
