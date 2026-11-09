# Faux fournisseur OpenID Connect (tests et développement)

Un fournisseur OIDC **sans vraie identité**, pour tester la connexion sociale de Floorlight
(EXT-50, ADR-051) sans compte Google, Microsoft ni Apple.

- Flux **code + PKCE (S256)** complet : le code est à usage unique, valable 60 secondes, et n'est
  échangé que contre le bon `code_verifier`, pour le bon client et la bonne adresse de retour.
- La page de connexion demande l'adresse, le nom, et si l'adresse est **vérifiée** : chaque cas de
  liaison se teste (adresse vérifiée ou non, refus).
- `response_mode=form_post` est accepté, comme chez Apple.
- Jeton d'identité signé en RS256, clé tirée au démarrage (`/jwks`).

## Variables

| Variable | Rôle | Exemple |
|---|---|---|
| `FAKE_OIDC_PUBLIC_URL` | adresse vue par le navigateur (émetteur, page de connexion) | `http://localhost:9400` |
| `FAKE_OIDC_INTERNAL_URL` | adresse vue par core-api sur le réseau Docker (jetons, clés) | `http://oidc-fake:9400` |
| `FAKE_OIDC_CLIENTS` | clients acceptés : `id:secret:préfixe-de-retour`, séparés par des virgules | `floorlight-local:secret-local:https://localhost:5443/api/v1/auth/oidc/` |

Le service n'est démarré qu'en local et pour les tests ; il n'a pas sa place en production.
