"""Point d'entrée : `python -m app` démarre le serveur avec des logs JSON."""

import uvicorn

from app.core.config import get_settings
from floorlight_observability import build_logging_config

# Durée pendant laquelle une connexion inactive reste ouverte (5 s par défaut chez uvicorn). Elle
# doit dépasser celle après laquelle le gateway jette ses connexions inactives (10 s) : sinon le
# gateway peut envoyer une requête sur une connexion qu'uvicorn ferme au même instant (500).
KEEP_ALIVE_SECONDS = 15


def main() -> None:
    settings = get_settings()
    uvicorn.run(
        "app.main:create_app",
        factory=True,
        host=settings.bind_host,
        port=settings.port,
        log_config=build_logging_config(settings.service_name, settings.log_level),
        access_log=False,
        timeout_keep_alive=KEEP_ALIVE_SECONDS,
    )


if __name__ == "__main__":
    main()
