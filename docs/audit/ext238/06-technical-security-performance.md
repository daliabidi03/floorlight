# 06 — Architecture, sécurité, performance et dette technique

Audit EXT-238 · commit audité `732163e6` (main, 24/11/2026) · plateforme en service : `https://localhost:5443` · mesures du 24/11/2026 (heures en heure de Paris).

Statuts : **Confirmé** (preuve reproductible), **Suspecté** (indice sans preuve complète), **Non vérifiable**, **Conforme**. Les identifiants `AUD-xx` renvoient au registre (`07-issues-registry.md`).

## 1. Architecture vérifiée

| Élément | Constat | Preuve | Statut |
|---|---|---|---|
| Point d'entrée unique | Le navigateur ne parle qu'à Nginx (`web`, 5443), qui relaie `/api/**` et `/ws` au gateway ; le gateway est lié à `127.0.0.1:8080` ; core-api (8081), market-engine, ai-service, risk-lab, Postgres et Redis ne sont publiés sur aucun port de l'hôte | `docker ps` (24/11 08:35) : seuls `web` (0.0.0.0:5173, 0.0.0.0:5443), gateway, Grafana, Prometheus, MLflow, Mailpit, oidc-fake (tous 127.0.0.1) sont publiés | Conforme |
| Routes internes | `/internal/**`, `/actuator/**`, `/v3/api-docs`, Swagger, `openapi.json` des services, `/.env`, `/.git/config` et des traversées encodées (`/api/v1/%2e%2e/internal/…`) ne sont pas joignables par l'adresse publique | sonde 2 (`probe2.json`, 18 adresses) : 404 ou page de l'application | Conforme |
| Contrats | Les contrats OpenAPI servis par les quatre services sont **identiques octet pour octet** (après tri des clés) à ceux du dépôt (`apps/web/openapi/*.json`) : core-api 204 opérations, market-engine 121, ai-service 43, risk-lab 65 ; le client TypeScript régénéré par `task typecheck` ne change aucun fichier | comparaison du 24/11 09:0x ; `git status` propre après `task typecheck` | Conforme |
| Couches | Aucun `any`, `@ts-ignore`, `console.log`, `TODO/FIXME`, `catch` vide, `System.out`, `print(` ou `except:` nu dans le code de production ; 1 seul `eslint-disable` (justifié, `useResolvedTokens.ts:18`) ; 9 `type: ignore` et 48 `noqa` côté Python | recherches `git grep` du 24/11 | Conforme |
| Argent en cohérence forte | Soumission d'ordre avec en-tête `Idempotency-Key` obligatoire ; exécution, liquidités et position écrites dans une même transaction (`TransactionTemplate`) avec verrou `PESSIMISTIC_WRITE` sur le portefeuille ; modèle d'exécution unique appelé chez market-engine (`POST /internal/v1/executions/simulate`) et importé tel quel par les backtests et l'agent IA (`floorlight_execution_model`) | `OrderController.java:49`, `OrderExecution.java:71`, `SpringDataPortfolios.java:18`, `MarketEngineExecutionModel.java:41`, `ai-service app/ml/trading_environment.py:25` | Conforme (ADR-002 D6, D7) |
| Calculs côté interface | Les seuls calculs financiers du navigateur sont pédagogiques (schémas de l'Académie, F-EDU-xx) ou explicatifs (effets des paramètres, F-ADM-02) ; les chiffres des portefeuilles, du risque et des backtests viennent de l'API | `features/academy/utils/diagram-formulas.ts`, `features/admin/utils/parameter-effects.ts` | Conforme ; constante `TRADING_DAYS_PER_YEAR` déclarée deux fois (AUD-22) |

Taille du code (hors tests et code généré) : interface 1 394 fichiers, 116 176 lignes ; Java 895 fichiers, 57 998 lignes ; Python 617 fichiers, 81 330 lignes.

Fichiers les plus longs (lisibilité, AUD-22) : `navigation.ts` 725 lignes (données de navigation, acceptable), `MyAnalysesPage.tsx` 554, `OrderTicket.tsx` 519, `LineChart.tsx` 517, `BacktestSetupForm.tsx` 452 ; Java : `DaliEngine.java` 724, `OrderService.java` 506 ; Python : `catalogue_build/curated.py` 772 (données), `risk_service.py` 676.

## 2. Authentification et autorisation (RBAC)

### 2.1 Règles lues dans le code

- **Rôles et permissions** (base, `core.role_permissions`, 32 permissions) : ADMIN 32 ; ANALYST 9 (`academy:learn, actuarial:use, ai:use, market:read, strategy:run, stress_results:read, stress_test:run, structuring:manage, structuring:read`) ; INSTRUCTOR 8 (`academy:learn, competition:manage, learner_progress:read, learning_content:manage, market:read, market_scenario:manage, stress_results:read, structuring:read`) ; TRADER 10 (`academy:learn, ai:use, arena:compete, game_room:play, market:read, order:place, portfolio:manage, strategy:run, stress_results:read, structuring:read`).
- **core-api** : 204 méthodes de contrôleur ; 136 portent `@PreAuthorize` (méthode ou classe) ; les 68 autres sont `/me/*` (données de la personne connectée), `/auth/*`, routes publiques (`/public/**`, glossaire, `platform/info`) et `/internal/*` (réseau Docker seulement, non routé par le gateway). Chaîne de filtres : `csrf` désactivé (API sans session, jeton porteur), `STATELESS`, chemins publics listés puis `authenticated()`, tout le reste `denyAll()` (`SecurityConfiguration.java`).
- **Services Python** : chaque route déclare sa permission par dépendance (`require_permission`, `require_any_permission`) ; market-engine 138 routes dont 40 publiques (`/public/**`, santé, `/internal/**`), ai-service 44 (2 publiques), risk-lab 65 (1 publique). Les tests `test_role_matrix.py` (trois services) et `EndpointRoleMatrixIntegrationTest` (core-api) vérifient chaque route pour chaque rôle.

### 2.2 Sondes sur la plateforme réelle (jamais par l'interface)

| Sonde | Volume | Résultat | Statut |
|---|---|---|---|
| Chaque route GET des quatre contrats × visiteur + 4 rôles | 1 250 requêtes (250 routes), 8 par seconde | 0 réponse 429, 0 réponse 5xx ; tous les refus attendus obtenus (401 visiteur, 403 rôle sans permission) ; 24 écarts bruts, tous expliqués : routes publiques par conception, bougies publiques d'un titre Yahoo réservées par licence (403 pour tous, `RESERVED_RESPONSES`), et 400/406 rendus avant 403 quand un paramètre obligatoire manque ou que l'en-tête `Accept` ne convient pas | Conforme ; ordre des contrôles : AUD-14 |
| Les 400/406 ci-dessus, rejoués avec des paramètres valides | 14 | 403 partout | Conforme |
| IDOR en lecture : le trader demande 13 ressources d'autres comptes (portefeuille, positions, transactions, risque, ordres, ordre, exécutions d'un ordre, export CSV, backtest, rapport PDF, job, run d'agent, conversation Dali) ; l'administrateur, un stress test de l'analyste | 14 | 403 ou 404 partout, sauf l'export CSV des exécutions : 200 avec l'en-tête seul (0 ligne) alors que le portefeuille visé a une exécution en base → **aucune fuite** | Conforme ; incohérence mineure AUD-20 |
| Jetons falsifiés : charge modifiée (rôle ADMIN et ses permissions) avec la signature d'origine, `alg: none`, signature retirée, audience changée, expiration passée × 4 services | 20 | 401 partout | Conforme |
| Écritures interdites : chaque route d'écriture (hors `/auth/**` et `/public/**`) appelée **seulement** par une identité qui n'y a pas droit, corps `{}`, identifiants de chemin aléatoires | 424 | **0 réponse 2xx** ; 164 × 401 (visiteur) ; 182 × 403 ; **78 × 400** `VALIDATION_FAILED` sur core-api : la validation des champs passe avant le contrôle de permission, et la réponse nomme les champs (ex. TRADER `POST /admin/announcements` → `audience`, `title`, `body`) | Conforme sur le fond (rien ne s'exécute) ; AUD-14 |
| CORS : requête préalable et GET depuis `https://attaquant.example` | 2 | 403, aucun `Access-Control-Allow-Origin` | Conforme |

Revendications du jeton d'accès (noms seulement) : `accountType, aud, exp, iat, iss, jti, permissions, roles, sid, sub`.

### 2.3 En-têtes de sécurité (réponses réelles)

- Pages : CSP stricte (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; … frame-ancestors 'none'; object-src 'none'`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- API : `Cache-Control: no-store`, `Content-Security-Policy: default-src 'none'`, `Referrer-Policy: no-referrer`, en-têtes de quota (`X-RateLimit-Burst-Capacity: 80`, `X-RateLimit-Replenish-Rate: 20`).
- **HSTS `max-age=0`** sur les deux (choix documenté pour `localhost`, ADR-005 § 3) et **`APP_ENV=development`** en service : acceptables pour un poste local, à changer avant tout déploiement (AUD-15).

### 2.4 Auditabilité

Journal d'audit en ajout seul, chaîné par hash (`core.audit_logs` : `previous_hash`, `hash`), partitionné par mois. Les actions sensibles observées sont bien journalisées, y compris celles des parcours de test : `SIMULATION_SETTINGS_CHANGED` (547 au total, avec le mode avant et après), `ORDER_PLACED`, `ORDER_EXECUTED`, `USER_DELETED_BY_ADMIN`, `AUDIT_LOG_EXPORTED`, `REFRESH_TOKEN_REUSED`… C'est ce journal qui a permis de reconstituer l'anomalie AUD-01.

## 3. Gestion des secrets (aucune valeur affichée)

| Contrôle | Résultat | Statut |
|---|---|---|
| Fichiers sensibles suivis par git | seul `.env.example` ; `.env` ignoré (`.gitignore:12`) | Conforme |
| Motifs de clés dans les fichiers suivis et l'historique (clés privées PEM, AWS, GitHub, Anthropic, Slack, Google) | 2 correspondances, toutes deux de faux positifs : en-tête PEM retiré d'une chaîne (`AppleClientSecret.java:50`) et clé de test générée à la volée (`NimbusOidcClientTest.java:292`) | Conforme |
| Variables sensibles dans la configuration des 11 images Floorlight | aucune | Conforme |
| Fichier `.env` dans les 6 conteneurs principaux | aucun | Conforme |
| Valeurs des 14 secrets de `.env` dans le bundle web servi (17 Mo) | 0 trouvée | Conforme |
| Valeurs des secrets en service comparées aux valeurs publiques de `.env.example` | **8 secrets sur 14 ont encore la valeur d'exemple écrite dans le dépôt** : mot de passe du superutilisateur Postgres, des 4 schémas, de Redis, de l'administrateur Grafana et des comptes de démonstration (administrateur compris) | **Confirmé — AUD-02 (P1)** |

Portée de AUD-02 : Postgres et Redis ne sont joignables que depuis le réseau Docker, Grafana depuis le poste seulement ; en revanche, l'interface web est publiée sur toutes les interfaces réseau du Mac (`docker-compose.yml` l. 475-477, sans adresse d'hôte). Toute personne du même réseau (Wi-Fi de l'école pendant la soutenance) qui connaît le mot de passe d'exemple peut se connecter en administrateur.

**Données qui quittent la plateforme.** Dali reformule ses réponses avec un modèle de langue externe quand il est configuré ; en service le 24/11 : fournisseur Groq (`api.groq.com`), modèles Qwen et GPT-OSS, clé définie (non affichée). La question de l'utilisateur et les passages du corpus partent donc chez ce fournisseur ; l'écran dit seulement « Reformulé par un modèle de langue » (AUD-25). Les autres services n'appellent que des sources de données publiques (Yahoo, institutions officielles, flux RSS) en lecture.

## 4. Performance et fiabilité

### 4.1 Lighthouse téléphone (médiane de 3)

Tableau complet du 24/11 (17 pages + accueil, quatre catégories) : `05` § 5. Le 24/11 : tableau de bord 91, Marchés 94, Stratégies 94, Agent IA 94, les autres 95 à 99 ; accueil public 89 et `/admin/statistics` 88 (pic de charge), nouvelles mesures en `05` § 5 bis. Cause des scores sous 95, lue dans les rapports JSON (ici ceux de la PR #94, 23/11 ; même profil le 24/11, TBT 273 à 339 ms) :

| Page | Score | TBT | Points perdus par le TBT | Tâches longues | Exécution JS (chunk commun + page) |
|---|---|---|---|---|---|
| Tableau de bord | 93 | 279 ms | 5,7 | 9 (max 208 ms) | 1 476 + 1 014 ms ; 115 fichiers JS |
| Marchés | 93 | 294 ms | 6,3 | 6 (max 189 ms) | 1 206 + 1 318 ms ; 103 fichiers JS |
| Trader | 93 | 306 ms | 6,6 | 9 (max 138 ms) | 1 215 + 907 ms ; 96 fichiers JS |
| Agent IA | 94 | 269 ms | 5,4 | 6 (max 137 ms) | 1 272 + 1 302 ms ; 94 fichiers JS |
| Pages à 97 et plus | 97-99 | ≤ 172 ms | ≤ 2,4 | ≤ 3 | — |

Cause commune : le **temps de blocage du fil principal** (exécution du JavaScript sur un téléphone simulé 4 fois plus lent), pas le réseau ni le décalage de mise en page. Le chunk commun `index-*.js` pèse 509 Ko (157 Ko compressés) ; `chart-theme` 173 Ko. Sur l'Agent IA, la baisse de 97 à 94 suit EXT-236-R2, qui rend les panneaux d'entraînement dès le premier affichage. AUD-12.

### 4.2 Requêtes

- Tableau de bord du trader : **14 requêtes au premier écran, 17 page entière**, pour un budget de 15 (mesure PR #94). Ce qui pèse : le portefeuille (5 requêtes : liste, positions, performance, feu de risque, répartition), l'Arène (2), l'Académie (2), la Salle des jeux (1), le bandeau de cotations (2), la coque (2). Différables sans perte au premier écran : Arène, Académie, Salle des jeux → 9. AUD-13.
- Marchés : **23 requêtes « sans jeton »** = 1 `/api/v1/auth/refresh` (restauration de la session par cookie, qui ne peut pas porter de jeton) + **22 logos** `/api/v1/market/public/logos/{SYMBOLE}` (balises `<img>`). Ces logos passent par le limiteur du gateway, compté **par adresse IP** sans jeton (rafale 80, 20 par seconde) : derrière le NAT d'une école, 30 élèves ouvrant Marchés en même temps enverraient 660 requêtes de logos sur la même clé, et `/auth/refresh` partage ce quota. Risque de 429 non mesuré en charge : **Suspecté**, AUD-11.

### 4.3 Temps de réponse de l'API

Sonde GET (24/11 vers 08 h 55, plateforme au repos, mesure côté client par l'adresse publique, pause de 120 ms de la sonde retirée) : sur les 545 réponses 200, **médiane ≈ 26 ms, p95 ≈ 114 ms** ; les plus lentes : `GET /api/v1/me/export` 5,0 s (export complet des données de la personne, acceptable), `GET /api/v1/market/overview/movers` 2,1 s, `GET /api/v1/ai/sentiment/themes` 1,6 s, `GET /api/v1/ai/market-signals/{symbol}` 1,4 s (3,6 s lors d'un second appel à 09 h 05), appelée par le tableau de bord (AUD-21). La mesure de latence de la série réelle (p95 < 300 ms sur les routes du parcours) est rapportée dans `09-test-evidence.md`.

### 4.4 Fiabilité des tests

- `GlobalSearch.test.tsx` et `LoginPage.test.tsx`, signalés instables sous charge dans EXT-236 : **20 passages isolés chacun, tous verts** (charge 3,1 à 3,3) ; **3 suites complètes, 1 866/1 866** (charge 5 à 10,8). Instabilité **non reproduite** sur machine calme : elle tient à la saturation de la machine (swap à 10,9 Go sur 11,3), pas au test.

## 5. Dette technique et qualité

| Sujet | Constat | Statut |
|---|---|---|
| `task typecheck` | **Rouge sur `main`** : `services/risk-lab/tests/test_boe_results.py:23` (mypy `comparison-overlap`), introduit le 20/11 par `01127018` (EXT-184), fusionné par la PR #70 ; la vérification locale de cette PR (journal l. 479) ne cite pas mypy | Confirmé — AUD-06 |
| CI GitHub | PR #75 à #94 (20 PR) : le job « Dossiers modifiés » n'a pas démarré (« recent account payments have failed or your spending limit needs to be increased »), les 3 autres sont sautés ; vérification locale seulement (ADR-032), sans `task typecheck` complet pour EXT-236-R2 | Confirmé — AUD-07 |
| Évaluation de Dali | Exactement au seuil sur 3 jeux : principal 97,0 % (98/101) pour 97 %, inédit-2 80,0 % (24/30) pour 80 %, rôles 100 % pour 100 % | Confirmé — AUD-08 |
| Ordre validation / autorisation | La validation des champs précède `@PreAuthorize` sur 78 routes d'écriture | Confirmé — AUD-14 |
| Sérialisation des décimaux | 119 valeurs de bougies en notation scientifique (`"2.4E+2"`), capital d'un backtest `"1E+4"` | Confirmé — AUD-16 |
| Constante dupliquée | `TRADING_DAYS_PER_YEAR = 252` déclarée dans deux fichiers du web | Confirmé — AUD-22 |

## 6. Ce qui n'a pas pu être mesuré ici

- Charge réelle de plusieurs dizaines d'utilisateurs derrière un NAT (AUD-11) : aucun outil de charge lancé, pour ne pas saturer la machine en swap.
- Fuites mémoire du navigateur sur une longue session : non mesurées (pas de profil de tas sur plusieurs heures).
- Requêtes N+1 : non mesurées dynamiquement (pas de journal SQL activé en service, ce qui aurait demandé un redémarrage de core-api pendant l'audit) ; aucune trace évidente à la lecture des services les plus longs.
- Dépendances obsolètes : non mesuré (versions figées et datées dans ADR-001 ; aucune requête aux registres de paquets pendant l'audit).
