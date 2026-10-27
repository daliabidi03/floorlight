# market-engine

Moteur de marché : génération des prix (Simulé, Rejeu historique, Réel différé), historique et bougies, indicateurs techniques, modèle d'exécution unique, backtesting, actualités et indicateurs macroéconomiques.

- Préfixe public (via le gateway) : `/api/v1/market/**` — exemple : `GET /api/v1/market/health`
- Schéma PostgreSQL : `market` (rôle `market_app`, sans droit sur les autres schémas)
- Métriques Prometheus : `GET /metrics` (réseau Docker interne uniquement)

## Authentification (SEC-06, ADR-005 §6)

- **Protégé par défaut** : toute route exige un jeton d'accès émis par core-api (`Authorization: Bearer …`), revérifié ici par [`libs/auth`](../../libs/auth/README.md) même si le gateway l'a déjà contrôlé. Seule `GET /api/v1/market/health` est publique.
- `app/api/routers.py` sépare les routes publiques, déclarées une à une, des routes protégées ; `tests/test_route_protection.py` échoue si une route de l'API répond sans jeton.
- `GET /api/v1/market/access` renvoie ce que le service sait de l'appelant (utilisateur, rôles, permissions, type de compte) : pratique pour vérifier toute la chaîne navigateur → gateway → service.
- Erreurs au format Problem Details : 401 `UNAUTHENTICATED`, 403 `FORBIDDEN`, 503 `AUTHENTICATION_UNAVAILABLE` (JWKS de core-api injoignable).

| Variable | Valeur par défaut |
|---|---|
| `CORE_API_JWKS_URL` | `http://core-api:8081/internal/v1/auth/jwks` |
| `JWT_ISSUER` | `floorlight-core-api` |
| `JWT_AUDIENCE` | `floorlight` |

## Organisation du code

| Dossier | Rôle |
|---|---|
| `app/api/` | routes HTTP, fines, sans logique métier |
| `app/schemas/` | schémas Pydantic des requêtes et réponses |
| `app/services/` | cas d'usage |
| `app/domain/` | règles et formules pures, sans framework |
| `app/core/` | configuration, base de données, sécurité (vérification des jetons) |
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
