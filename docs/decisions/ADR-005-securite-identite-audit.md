# ADR-005 — Sécurité, identité et journal d'audit (Phase 2)

- **Statut :** accepté le 27/10/2026 (décisions prises en autonomie pendant la Phase 2, CLAUDE.md §14)
- **Exigences concernées :** SEC-00 à SEC-07, ADM-01, EXT-07, CTX-01
- **Documents liés :** [ADR-002](ADR-002-architecture.md) D3 et D4, [`docs/modele-de-donnees.md`](../modele-de-donnees.md) §2.1, [`docs/architecture.md`](../architecture.md)

Cet ADR précise la mise en œuvre de l'ADR-002 D3. Il sert de **contrat commun** à `core-api`, au `gateway` et aux services Python.

---

## 1. Jetons

### Jeton d'accès (JWT)

| Élément | Valeur |
|---|---|
| Signature | **ES256** (ECDSA P-256), clé privée détenue par `core-api` seul |
| Durée de vie | 15 minutes |
| En-tête | `alg: ES256`, `typ: JWT`, `kid` = empreinte RFC 7638 de la clé publique |
| `iss` | `floorlight-core-api` |
| `aud` | `floorlight` |
| `sub` | UUID de l'utilisateur |
| `roles` | ex. `["TRADER"]` |
| `permissions` | ex. `["market:read", "order:place"]` |
| `accountType` | `COLLABORATOR` ou `CLIENT` |
| `jti`, `iat`, `exp` | identifiant unique, émission, expiration |
| Tolérance d'horloge | 30 secondes partout |

Aucune donnée personnelle dans le jeton (ni e-mail ni pseudonyme, SEC-05).

**JWKS** : `GET http://core-api:8081/internal/v1/auth/jwks` (réseau Docker uniquement, jamais routé par le gateway). Le gateway et les services Python le lisent, le gardent en cache et le relisent quand un `kid` inconnu arrive.

### Jeton de rafraîchissement

- Valeur opaque aléatoire de 256 bits, stockée **hachée (SHA-256)** dans `core.refresh_tokens` ; durée de vie 7 jours.
- Cookie `floorlight_refresh` : `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`. JavaScript ne peut pas le lire ; le navigateur ne l'envoie qu'aux routes d'authentification.
- **Rotation** : chaque `POST /api/v1/auth/refresh` révoque le jeton présenté et en émet un nouveau de la même **famille**.
- **Détection de réutilisation** : présenter un jeton déjà révoqué révoque toute la famille (vol probable) et journalise `REFRESH_TOKEN_REUSED`.
- Le jeton d'accès reste **en mémoire** dans le navigateur (jamais dans `localStorage`) ; au rechargement de la page, l'interface appelle `/auth/refresh`.

Protection CSRF : le cookie n'est envoyé que par des requêtes du même site (`SameSite=Strict`) et seulement sur `/api/v1/auth` ; les autres routes s'authentifient par l'en-tête `Authorization`, qu'un site tiers ne peut pas ajouter.

## 2. Mots de passe, verrouillage, 2FA

| Sujet | Choix |
|---|---|
| Hachage | **Argon2id** (Spring Security, paramètres recommandés : 16 Mo, 2 itérations) |
| Politique | 12 à 128 caractères ; refusé s'il contient la partie locale de l'e-mail ou le pseudonyme, ou s'il figure dans la liste des mots de passe les plus courants (NIST SP 800-63B : la longueur et la liste noire plutôt que des règles de composition) |
| Verrouillage | 5 échecs consécutifs (mot de passe ou code 2FA) → compte verrouillé 15 minutes, e-mail d'alerte au titulaire ; un administrateur peut déverrouiller |
| Message d'échec | toujours le même (« E-mail ou mot de passe incorrect »), que le compte existe ou non : pas d'énumération des comptes |
| Inscription d'un e-mail déjà utilisé | même réponse qu'une inscription réussie ; le titulaire reçoit un e-mail l'informant de la tentative |
| 2FA | **TOTP RFC 6238** (HMAC-SHA1, 6 chiffres, pas de 30 s, ±1 pas de tolérance), implémenté dans le domaine (~60 lignes, testé avec les vecteurs de la RFC) ; un code déjà utilisé est refusé (rejeu) ; secret chiffré en AES-GCM |
| Connexion avec 2FA | `POST /auth/login` → `TOTP_REQUIRED` + jeton de défi signé (5 min) → `POST /auth/login/totp` |
| Jetons d'e-mail | vérification d'e-mail 24 h, mot de passe oublié 30 min, invitation 72 h ; usage unique ; stockés hachés ; transmis dans le **fragment** de l'URL (`/verify-email#token=…`), jamais envoyé au serveur web ni écrit dans ses logs |

## 3. Données sensibles (SEC-03, SEC-05)

| Donnée | Protection |
|---|---|
| E-mail | chiffré **AES-256-GCM** (IV aléatoire de 96 bits, octet de version de clé) par un **convertisseur JPA** appliqué automatiquement au type `SensitiveText` ; recherche par **HMAC-SHA256** de l'e-mail normalisé (colonne `email_lookup`) |
| Secret TOTP | chiffré de la même façon |
| Mot de passe | Argon2id, jamais chiffré ni journalisé |
| Clés | variables d'environnement générées par `task env` (`JWT_SIGNING_KEY`, `JWT_PUBLIC_KEY`, `FIELD_ENCRYPTION_KEY`, `EMAIL_LOOKUP_KEY`, `AUDIT_CHAIN_KEY`) ; jamais dans le code ni dans git ; `core-api` refuse de démarrer si l'une manque |
| Logs | aucun e-mail, mot de passe ou jeton ; vérifié par un test |
| Export | `GET /api/v1/me/export` : toutes les données du titulaire en JSON |
| Suppression | `DELETE /api/v1/me` : données personnelles effacées (e-mail, pseudonyme, mot de passe, 2FA), jetons révoqués, statut `DELETED` ; l'UUID reste dans le journal d'audit, qui ne contient aucune donnée personnelle |
| HTTPS | le conteneur web sert l'interface en HTTPS (port 5443, certificat autosigné généré au premier démarrage) et redirige HTTP vers HTTPS ; les appels internes restent en HTTP sur le réseau Docker isolé. `Strict-Transport-Security` n'est envoyé qu'en production : sur `localhost`, il forcerait HTTPS sur tous les autres ports (Grafana, Mailpit, MLflow) |

## 4. Rôles, permissions, types de compte (SEC-02, CTX-01)

Un utilisateur peut avoir plusieurs rôles ; ses permissions sont l'union de celles de ses rôles. Les permissions sont des codes `ressource:action`, contrôlés **côté serveur** (`@PreAuthorize("hasAuthority('user:manage')")`, `require_permission("stress_test:run")`).

| Permission | TRADER | ANALYST | INSTRUCTOR | ADMIN | Contrôlée à partir de |
|---|:-:|:-:|:-:|:-:|---|
| `market:read` | ✓ | ✓ | ✓ | ✓ | P3 |
| `order:place` · `portfolio:manage` | ✓ | | | ✓ | P4 |
| `strategy:run` · `ai:use` | ✓ | ✓ | | ✓ | P5, P7 |
| `academy:learn` · `arena:compete` | ✓ | ✓ | ✓ | ✓ | P6 |
| `stress_test:run` · `actuarial:use` | | ✓ | | ✓ | P8, P9 |
| `learning_content:manage` · `competition:manage` · `market_scenario:manage` · `learner_progress:read` | | | ✓ | ✓ | P6 |
| `user:read` · `user:manage` | | | | ✓ | **P2** |
| `audit:read` · `audit:verify` | | | | ✓ | **P2** |
| `market_data:manage` · `simulation_settings:manage` · `ai_model:manage` · `ai_data:manage` · `stress_scenario:manage` · `results:read` · `statistics:read` · `supervision:read` | | | | ✓ | P3 à P10 |

Le catalogue complet est créé dès la Phase 2 (migration Flyway) ; chaque phase **branche** le contrôle de ses permissions.

**Types de compte (CTX-01)** :

- `CLIENT` : client de l'expert financier ; **s'inscrit lui-même**, reçoit le rôle `TRADER` ; peut recevoir `ANALYST`.
- `COLLABORATOR` : collaborateur interne ; **invité par un administrateur** (e-mail d'invitation, choix du mot de passe), rôles au choix.
- Règle du domaine : `ADMIN` et `INSTRUCTOR` sont réservés aux collaborateurs. Un administrateur ne peut ni se retirer le rôle `ADMIN`, ni désactiver son propre compte : la plateforme garde toujours un administrateur actif.

## 5. Journal d'audit chaîné (SEC-07, EXT-07)

| Sujet | Choix |
|---|---|
| Écriture | événement `AuditableAction` (module `shared`) publié par le module concerné et écrit par un écouteur **synchrone** du module `audit`, **dans la même transaction** que l'action : une action importante et sa ligne d'audit sont validées ou annulées ensemble. (Les effets secondaires asynchrones d'`OrderExecuted`, en Phase 4, passeront par le registre d'événements, ADR-002 D6.) |
| Chaîne | `hash = HMAC-SHA256(clé, contenu canonique de la ligne + previous_hash)` ; la première ligne part d'un `previous_hash` de 64 zéros |
| Pourquoi un HMAC plutôt qu'un simple SHA-256 | quelqu'un qui peut écrire dans la base pourrait modifier une ligne puis **recalculer** tous les SHA-256 suivants ; sans la clé, qui n'est pas dans la base, il ne peut pas recalculer un HMAC valide |
| Contenu canonique | chaque champ encodé `longueur:valeur` (sans ambiguïté), horodatage UTC à la microseconde, détails triés par clé (valeurs texte uniquement) |
| Ordre | verrou consultatif PostgreSQL (`pg_advisory_xact_lock`) pendant l'ajout : deux transactions simultanées ne peuvent pas s'accrocher à la même ligne précédente |
| Ajout seul | trigger qui refuse `UPDATE`, `DELETE` et `TRUNCATE` ; même un administrateur de base qui le contourne est détecté par la vérification |
| Vérification | recalcule toute la chaîne ; renvoie le nombre de lignes vérifiées, la dernière empreinte, ou la **première ligne altérée** et la raison (contenu modifié, ligne supprimée ou insérée) ; elle-même journalisée |
| Contenu | acteur (UUID, rôles), action, cible, détails **sans donnée personnelle**, correlation-id |
| Limite assumée | la suppression des **dernières** lignes n'est pas détectable par la chaîne seule ; le trigger l'empêche, et l'écran affiche la dernière empreinte vérifiée, que l'administrateur peut noter |

Actions journalisées en Phase 2 : inscription, vérification d'e-mail, connexion réussie ou refusée, verrouillage, déconnexion, réutilisation d'un jeton de rafraîchissement, mot de passe oublié et réinitialisé, mot de passe modifié, 2FA activée ou désactivée, profil modifié, export, suppression du compte, invitation, rôles modifiés, statut modifié, déverrouillage, 2FA réinitialisée par un administrateur, accès refusé, vérification du journal.

## 6. Gateway et services Python (SEC-06)

| Sujet | Choix |
|---|---|
| Routes publiques au gateway | `OPTIONS` (CORS), `/api/v1/auth/**`, `/api/v1/health`, `/api/v1/platform/info`, `/api/v1/{market,ai,risk-lab}/health`, `/ws/**` (authentification sur la trame STOMP `CONNECT`, ADR-002 D4) |
| Toutes les autres routes | JWT valide exigé (signature via JWKS, `iss`, `aud`, expiration) ; sinon **401** |
| Défense en profondeur | `core-api` et chaque service Python **revérifient** le JWT ; chaque service Python protège par défaut toutes ses routes sauf `/health` |
| Rate limiting (Redis) | routes qui vérifient un mot de passe ou envoient un e-mail (`login`, `login/totp`, `register`, `password-reset/**`, `email-verification/**`, `invitations/**`) : **30 requêtes par minute et par adresse IP** (rafale de 30) ; toutes les autres, dont `/auth/refresh` et `/auth/logout` : 20 requêtes par seconde (rafale de 40) par utilisateur, ou par adresse IP sans jeton, quota commun aux quatre services ; au-delà : **429** avec `Retry-After` (voir §9) |
| Adresse IP | lue dans `X-Forwarded-For` ajouté par le Nginx du conteneur web (un seul proxy de confiance) ; le port du gateway n'est publié que sur `127.0.0.1` |
| Erreurs | format **Problem Details** (RFC 9457, `application/problem+json`) avec un message en français et un `code` stable (`UNAUTHENTICATED`, `FORBIDDEN`, `VALIDATION_FAILED`, `RATE_LIMITED`…) |
| Validation | Bean Validation, Pydantic et zod sur chaque entrée ; requêtes paramétrées uniquement |

## 7. Comptes de démonstration (`task seed`)

`task seed` appelle `POST /internal/v1/demo-accounts` (route qui n'existe que si `APP_ENV=development`, jamais routée par le gateway) : un compte par rôle (`admin@floorlight.test`, `instructeur@…`, `analyste@…`, `trader@…`), e-mail vérifié, mot de passe lu dans `DEMO_ACCOUNTS_PASSWORD`. Sans effet si les comptes existent déjà. Le domaine `.test` est réservé (RFC 2606) : aucun e-mail ne peut partir vers une vraie personne.

## 8. Conséquences

- Nouvelles dépendances (ADR-001 mis à jour) : Spring Security, OAuth2 Resource Server (Nimbus JOSE), Spring Mail, Bouncy Castle (Argon2) côté Java ; PyJWT + cryptography côté Python ; react-hook-form, zod, @hookform/resolvers, qrcode côté web.
- `task env` génère les clés manquantes dans `.env` sans toucher aux valeurs existantes.
- Les permissions marquées « P3 à P10 » existent mais ne protègent encore aucune route : chaque phase ajoute ses contrôles et ses tests de refus.

## 9. Décisions prises pendant la réalisation

| Sujet | Décision | Raison |
|---|---|---|
| Quota des routes d'authentification | 30 par minute et par IP, **seulement** sur les routes qui vérifient un mot de passe ou envoient un e-mail ; prévu à l'origine : 10 par minute sur tout `/api/v1/auth/**` | constaté pendant les tests de bout en bout : chaque chargement de page appelle `/auth/refresh`, et une classe derrière le NAT de l'école partage une seule adresse IP. Le verrouillage après 5 échecs protège chaque compte ; le cookie de rafraîchissement (256 bits) ne se devine pas |
| Indice de session | clé `floorlight.session` dans `localStorage` (« une session a été ouverte ici »), posée à la connexion, retirée à la déconnexion ; sans elle, l'interface n'appelle pas `/auth/refresh` | le cookie est `HttpOnly` : l'interface ne peut pas savoir s'il existe ; sans indice, chaque visiteur anonyme déclenchait un 401 inutile. L'indice ne contient rien de secret |
| Rafraîchissement entre onglets | un seul renouvellement à la fois, dans l'onglet et entre onglets (verrou Web Locks) | sinon deux onglets présenteraient le même cookie : le serveur y verrait une réutilisation et révoquerait la session |
| En-têtes de sécurité du gateway | ceux de Spring Security (sur toutes les réponses, y compris 401, 404, 429, 503) remplacent le filtre `SecureHeaders` ; `X-XSS-Protection: 0` (recommandation OWASP), CSP de l'API `default-src 'none'` | un filtre de route ne s'applique pas à une réponse produite avant le routage |
| JWKS injoignable | gateway et services Python répondent **503** `AUTHENTICATION_UNAVAILABLE`, pas 401 | un jeton valide ne doit pas faire déconnecter l'utilisateur pendant une panne de core-api |
| Erreurs | Problem Details partout, y compris le 503 « service indisponible » du gateway (avec `instance` = chemin) ; le contrat OpenAPI décrit chaque 4xx/5xx avec le schéma `ProblemDetail` | le client TypeScript généré connaît le vrai format des erreurs |
| Contrat OpenAPI | les champs des réponses sont obligatoires ; ceux qui peuvent valoir `null` le déclarent (`types = {"…", "null"}`) | types TypeScript exacts (`email: string \| null`), sans vérifications inutiles dans l'interface |
| Services Python | JWKS lu à la première requête, gardé 5 minutes, relu sur `kid` inconnu au plus toutes les 10 s, délai de 3 s ; un test parcourt toutes les routes et échoue si l'une n'est pas protégée | démarrage sans core-api ; aucune route oubliée en Phase 3 et suivantes |
| Tests de bout en bout | la structure de l'interface (clavier, affichage, barre latérale) est vérifiée avec une API simulée, à chaque CI ; les parcours réels (inscription → e-mail → connexion → profil → déconnexion, administration, audit) tournent sur la plateforme démarrée (`task test:e2e:stack`) | sur la plateforme réelle, chaque test de structure demanderait une vraie connexion, au-delà du quota par adresse IP |

