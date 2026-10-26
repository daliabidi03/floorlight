"""Point d'entrée : `python -m app` démarre le serveur avec des logs JSON."""

import uvicorn

from app.core.config import get_settings
from floorlight_observability import build_logging_config


def main() -> None:
    settings = get_settings()
    uvicorn.run(
        "app.main:create_app",
        factory=True,
        host=settings.bind_host,
        port=settings.port,
        log_config=build_logging_config(settings.service_name, settings.log_level),
        access_log=False,
    )


if __name__ == "__main__":
    main()
