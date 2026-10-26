# market-engine

Moteur de marché : génération des prix (Simulé, Rejeu historique, Réel différé), historique et bougies, indicateurs techniques, modèle d'exécution unique, backtesting, actualités et indicateurs macroéconomiques.

- Préfixe public (via le gateway) : `/api/v1/market/**` — exemple : `GET /api/v1/market/health`
- Schéma PostgreSQL : `market` (rôle `market_app`, sans droit sur les autres schémas)
- Métriques Prometheus : `GET /metrics` (réseau Docker interne uniquement)

## Organisation du code

| Dossier | Rôle |
|---|---|
| `app/api/` | routes HTTP, fines, sans logique métier |
| `app/schemas/` | schémas Pydantic des requêtes et réponses |
| `app/services/` | cas d'usage |
| `app/domain/` | règles et formules pures, sans framework |
| `app/core/` | configuration, base de données |
| `app/workers/` | worker des calculs longs (à partir de la Phase 5) |
| `alembic/` | migrations du schéma `market` |
| `tests/` | tests pytest |

## Commandes (depuis ce dossier)

```bash
uv sync                                   # installer les dépendances
uv run pytest                             # tests
uv run ruff check . && uv run mypy app tests alembic
uv run python -m app.export_openapi openapi.json   # contrat OpenAPI, sans démarrer le service
```

Le service démarre normalement avec toute la plateforme : `task up` à la racine du dépôt.
