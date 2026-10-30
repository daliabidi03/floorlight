"""Attend que le fil des prix publie : la plateforme n'est prête qu'avec des prix (`task up`).

Au premier démarrage, market-feed construit d'abord l'historique de départ (une à trois minutes
selon la machine). Son conteneur est déjà « en bonne santé » pendant ce temps, car il bat son
cœur pour ne pas être déclaré mort, mais aucun prix ne circule encore. Le fil publie son état
toutes les 5 secondes dans `market:status` : il tourne si ce battement a moins de 30 secondes,
le même seuil que market-engine (`HEARTBEAT_TIMEOUT_SECONDS`, `app/services/quote_channels.py`).

Exécuté dans le conteneur market-feed (Python et le client Redis y sont déjà) :
`docker compose exec -T market-feed python - < infra/scripts/wait_for_price_feed.py`.
"""

import json
import os
import sys
import time
from datetime import UTC, datetime

import redis

STATUS_KEY = "market:status"
HEARTBEAT_TIMEOUT_SECONDS = 30
WAIT_LIMIT_SECONDS = 600
POLL_SECONDS = 2
REPORT_EVERY_SECONDS = 30


def heartbeat_age_seconds(client: redis.Redis) -> float | None:
    """Âge du dernier battement publié par le fil ; rien tant qu'il n'a jamais publié."""
    message = client.get(STATUS_KEY)
    if message is None:
        return None
    heartbeat = datetime.fromisoformat(json.loads(message)["heartbeatAt"])
    return (datetime.now(UTC) - heartbeat).total_seconds()


def main() -> int:
    client = redis.Redis(
        host=os.environ["REDIS_HOST"],
        port=int(os.environ["REDIS_PORT"]),
        password=os.environ["REDIS_PASSWORD"],
    )
    started = time.monotonic()
    next_report = started + REPORT_EVERY_SECONDS
    while time.monotonic() - started < WAIT_LIMIT_SECONDS:
        age = heartbeat_age_seconds(client)
        if age is not None and age <= HEARTBEAT_TIMEOUT_SECONDS:
            print(f"Fil des prix en marche (attendu {time.monotonic() - started:.0f} s).")
            return 0
        if time.monotonic() >= next_report:
            print("Fil des prix en préparation (historique de départ)…", flush=True)
            next_report += REPORT_EVERY_SECONDS
        time.sleep(POLL_SECONDS)
    print(
        "Le fil des prix ne publie toujours pas après 10 minutes : voir « task logs -- market-feed ».",
        file=sys.stderr,
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
