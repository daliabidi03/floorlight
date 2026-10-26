# ai-service

IA des marchés : prédiction de tendances, recommandations de portefeuille, anomalies, analyse des sentiments, agent de trading RL et explications XAI.

- Préfixe public (via le gateway) : `/api/v1/ai/**` — exemple : `GET /api/v1/ai/health`
- Schéma PostgreSQL : `ai` (rôle `ai_app`, sans droit sur les autres schémas)
- Métriques Prometheus : `GET /metrics` (réseau Docker interne uniquement)

## Organisation du code

| Dossier | Rôle |
|---|---|
| `app/api/` | routes HTTP, fines, sans logique métier |
| `app/schemas/` | schémas Pydantic des requêtes et réponses |
| `app/services/` | cas d'usage |
| `app/domain/` | règles et formules pures, sans framework |
| `app/ml/` | entraînement, inférence et explications XAI des modèles |
| `app/core/` | configuration, base de données |
| `app/workers/` | worker des calculs longs (à partir de la Phase 5) |
| `alembic/` | migrations du schéma `ai` |
| `tests/` | tests pytest |

## Commandes (depuis ce dossier)

```bash
uv sync                                   # installer les dépendances
uv run pytest                             # tests
uv run ruff check . && uv run mypy app tests alembic
uv run python -m app.export_openapi openapi.json   # contrat OpenAPI, sans démarrer le service
```

Le service démarre normalement avec toute la plateforme : `task up` à la racine du dépôt.
