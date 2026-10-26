"""Écrit le contrat OpenAPI du service dans un fichier, sans démarrer le serveur ni la base.

Utilisé par `task api:export` : le client TypeScript du frontend est généré depuis ce fichier.
Usage : python -m app.export_openapi <fichier.json>
"""

import json
import sys
from pathlib import Path

from app.core.config import Settings
from app.main import create_app

# La base n'est jamais contactée : l'export lit seulement la description des routes.
UNUSED_DATABASE_URL = "postgresql+psycopg://openapi-export@localhost/unused"


def main() -> None:
    target = Path(sys.argv[1])
    app = create_app(Settings(DATABASE_URL=UNUSED_DATABASE_URL))
    target.write_text(json.dumps(app.openapi(), indent=2, ensure_ascii=False) + "\n", "utf-8")


if __name__ == "__main__":
    main()
