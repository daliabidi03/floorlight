# floorlight-observability

Petit paquet Python partagé par `market-engine`, `ai-service` et `risk-lab` ([ADR-004](../../docs/decisions/ADR-004-socle-technique.md)).
Il apporte, en une ligne (`instrument_app(app, service_name)`), ce que NFR-05 exige de chaque service :

| Module | Rôle |
|---|---|
| `correlation.py` | lit ou crée l'en-tête `X-Correlation-Id`, le rend disponible pendant la requête et le renvoie dans la réponse |
| `json_logging.py` | logs JSON sur une ligne : horodatage UTC, niveau, service, message, correlation-id |
| `access_log.py` | une ligne de log par requête : méthode, chemin, statut, durée |
| `metrics.py` | histogramme Prometheus `http_server_requests_seconds` (même nom que Spring Boot) et point `/metrics` |

```bash
uv sync
uv run pytest
uv run ruff check . && uv run mypy src tests
```
