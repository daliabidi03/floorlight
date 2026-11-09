"""Démarre le faux fournisseur : `python -m oidc_fake` (variables FAKE_OIDC_*)."""

import os

import uvicorn

from oidc_fake.provider import ProviderState, create_app, parse_clients

DEFAULT_PORT = 9400


def main() -> None:
    public_url = os.environ.get("FAKE_OIDC_PUBLIC_URL", f"http://localhost:{DEFAULT_PORT}")
    state = ProviderState(
        public_url=public_url,
        internal_url=os.environ.get("FAKE_OIDC_INTERNAL_URL", public_url),
        clients=parse_clients(os.environ.get("FAKE_OIDC_CLIENTS", "")),
    )
    host = os.environ.get("FAKE_OIDC_HOST", "0.0.0.0")  # noqa: S104 : conteneur, réseau Docker
    uvicorn.run(create_app(state), host=host, port=DEFAULT_PORT)


if __name__ == "__main__":
    main()
