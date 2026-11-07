# Revue de sécurité : OWASP Top 10 (2021)

Revue du 07/11/2026, sur la plateforme démarrée. Chaque ligne dit ce qui a été **vérifié en lançant** et ce qui repose sur des tests. Les détails d'identité sont dans ADR-005.

## Résultat

| Risque | Verdict | Ce qui a été vérifié |
|---|---|---|
| A01 Contrôle d'accès | conforme | Sans jeton, toutes les routes sondées répondent 401, y compris celles de la Phase 11. `/internal` et `/actuator` répondent 404 au gateway. Le propriétaire est vérifié côté serveur : un autre utilisateur reçoit 404 (`LiveStrategyIntegrationTest`, `WeeklyReportIntegrationTest`, `test_strategy_studies_integration.py`). `test_route_protection.py` couvre chaque route de market-engine |
| A02 Défaillances cryptographiques | conforme | Mots de passe hachés, champs sensibles en AES-GCM (`AesGcmFieldCipherTest`), TLS, aucun secret suivi par git (recherche de clés et de fichiers `.env`, `.pem`, `.key` : rien). HSTS à 31 536 000 en production, à 0 en local par choix (ADR-005 §3) |
| A03 Injection | conforme | Requêtes paramétrées ; les seules chaînes SQL assemblées portent des constantes. Aucun `dangerouslySetInnerHTML`. Textes échappés dans les PDF (`xml()`). Cellules CSV protégées contre les formules (CWE-1236) |
| A04 Conception non sûre | conforme, avec une réserve | Clé d'idempotence des ordres, limites de risque côté serveur, 5 stratégies en direct au plus. **Réserve :** aucun quota de calculs longs par personne, seul le rate limiting du gateway les borne |
| A05 Mauvaise configuration | **corrigé** | **Trouvé :** MLflow, Prometheus, Grafana et Mailpit écoutaient sur toutes les interfaces du poste, sans authentification pour MLflow. Ils sont limités à `127.0.0.1`. En-têtes vérifiés : CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`. CORS : une origine étrangère reçoit 403. Conteneurs sans root. Actuator limité à `health`, `info`, `prometheus` |
| A06 Composants vulnérables | **corrigé** | **Trouvé :** Pillow 12.3.0 dans market-engine, 39 vulnérabilités connues : passé en 13.0.0, comme les deux autres services. Puis 0 vulnérabilité : `npm audit`, `pip-audit` sur les 3 services Python, base OSV sur les 199 dépendances Java |
| A07 Authentification | conforme | Verrouillage après échecs, refresh token rotatif et réutilisation détectée, 2FA TOTP, politique de mot de passe (`identity.spec.ts`, tests du module `identity`) |
| A08 Intégrité | conforme | Verrous de dépendances (`uv.lock`, `package-lock.json`), journal d'audit chaîné par hash et vérifiable (EXT-07) |
| A09 Journalisation | conforme | Audit des connexions, ordres, rôles, paramètres, modèles et scénarios, dont les actions de la Phase 11 (`LIVE_STRATEGY_*`, `ISLAMIC_SCREENING_CHANGED`). `infra/ci/test_audit_actions.py` refuse une action Python inconnue de core-api |
| A10 SSRF | conforme, avec une réserve | Seule URL libre : le flux d'actualités. HTTPS seul, ni port, ni IP, ni identifiants ; chaque requête, redirections comprises, vérifie que le nom résout vers une adresse publique (`test_feed_address.py`). **Réserve :** un changement DNS entre le contrôle et la connexion n'est pas couvert |

## Fausses alertes écartées

`/actuator/env`, `/internal/v1/instruments`, `/docs`, `/openapi.json` et `/v3/api-docs` répondent 200 sur le port du site : c'est la page de l'application (`text/html`), renvoyée pour toute adresse inconnue. Au gateway, ces mêmes adresses répondent 404 ou 401.

## Limites de cette revue

- Revue menée par l'auteur du code : ce n'est pas un test d'intrusion.
- Le mode production (HSTS réel, domaine public) n'est pas déployé (NFR-12 reportée).
- La base OSV ne connaît que ce qui y est déclaré.
