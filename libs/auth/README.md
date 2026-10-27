# floorlight-auth

Petit paquet Python partagé par `market-engine`, `ai-service` et `risk-lab` (SEC-02, SEC-06).
Chaque service y **revérifie** le jeton d'accès déjà contrôlé par le gateway (défense en profondeur)
et applique les permissions **côté serveur** ([ADR-002](../../docs/decisions/ADR-002-architecture.md) D3,
[ADR-005](../../docs/decisions/ADR-005-securite-identite-audit.md) §1, §4 et §6).

| Module | Rôle |
|---|---|
| `user.py` | `AuthenticatedUser` (immuable : `user_id`, `roles`, `permissions`, `account_type`) et `AccountType` |
| `signing_keys.py` | `JwksKeyProvider` : clés publiques lues dans le JWKS de core-api, à la première requête, gardées 5 min, relues quand un `kid` inconnu arrive (au plus une fois toutes les 10 s), délai d'attente 3 s |
| `tokens.py` | `AccessTokenVerifier` : **ES256 seul** (refuse `none`, HS256…), `iss`, `aud`, `exp`, `iat`, `nbf` avec 30 s de tolérance d'horloge, revendications obligatoires |
| `dependencies.py` | dépendances FastAPI `get_authenticated_user` (401) et `require_permission("…")` (403), `install_authentication` |
| `problems.py` | réponses d'erreur Problem Details (RFC 9457, `application/problem+json`) et leur description OpenAPI |
| `errors.py` | les trois erreurs : `AuthenticationError`, `PermissionDeniedError`, `AuthenticationUnavailableError` |
| `testing.py` | **tests uniquement** : `TokenFactory` (jetons signés par une clé jetable), `StaticKeyProvider`, `tamper` |

## Utilisation dans un service

```python
install_authentication(app, AccessTokenVerifier(JwksKeyProvider(settings.core_api_jwks_url)))

# Toutes les routes de ce routeur exigent un jeton valide
router = APIRouter(
    dependencies=[Depends(get_authenticated_user)], responses=AUTHENTICATION_RESPONSES
)


@router.post("/stress-tests", dependencies=[Depends(require_permission("stress_test:run"))])
def run_stress_test(user: CurrentUser) -> ...: ...
```

## Réponses d'erreur

| Cas | Statut | `code` |
|---|---|---|
| en-tête `Authorization: Bearer` absent, jeton mal formé, expiré, mal signé, mauvais `iss` ou `aud`, `kid` inconnu | 401 (+ `WWW-Authenticate: Bearer`) | `UNAUTHENTICATED` |
| permission manquante | 403 | `FORBIDDEN` |
| JWKS de core-api injoignable ou illisible | 503 | `AUTHENTICATION_UNAVAILABLE` |

Le client reçoit toujours le même message pour un 401 : la raison précise n'est écrite que dans le
journal du service. Le jeton lui-même n'est **jamais** journalisé (vérifié par un test).

## Commandes (depuis ce dossier)

```bash
uv sync
uv run pytest
uv run ruff check . && uv run mypy src tests
```
