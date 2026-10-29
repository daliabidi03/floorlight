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
- **Fenêtre de grâce de 10 secondes** (décision du 28/10/2026, §10) : un jeton remplacé depuis moins de 10 s, présenté de nouveau, rend **la même paire** de jetons, sans nouvelle session.
- **Détection de réutilisation** : au-delà de la fenêtre, présenter un jeton déjà révoqué révoque toute la famille (vol probable) et journalise `REFRESH_TOKEN_REUSED`.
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
| HTTPS | le conteneur web sert l'interface en HTTPS (port 5443) et redirige HTTP vers HTTPS ; les appels internes restent en HTTP sur le réseau Docker isolé. `Strict-Transport-Security` n'est envoyé qu'en production : sur `localhost`, il forcerait HTTPS sur tous les autres ports (Grafana, Mailpit, MLflow). Certificat : voir ci-dessous |

**Certificat HTTPS local reconnu par le système (décision du 28/10/2026).**

- **Contexte.** Le certificat autosigné créé par le conteneur web faisait afficher « Cette connexion n'est pas privée » par Safari, Chrome et Firefox. Accepter cet avertissement habitue à l'ignorer, ce qui est le contraire de ce qu'enseigne la sécurité.
- **Choix : mkcert** (1.4.4, ADR-001).
  - `mkcert -install`, lancé **une fois** par le développeur (mot de passe administrateur), crée une autorité de certification locale et l'ajoute aux magasins de confiance du système et de Firefox.
  - `task cert`, appelée par `task up`, crée le certificat de `localhost`, `127.0.0.1` et `::1` dans `infra/certs/`, **seulement s'il manque**.
  - Si mkcert est absent, ou si son autorité n'est pas installée, la commande s'arrête avec un message qui dit quoi installer ou lancer.
  - Le conteneur web lit `infra/certs/` en lecture seule (`/etc/nginx/local-certs`) et sert ce certificat. Sans lui, il crée un certificat autosigné, comme avant.
- **Jamais dans git** : `infra/certs/*` est ignoré, sauf son README. La clé de l'autorité (`rootCA-key.pem`) reste dans le dossier de mkcert (`mkcert -CAROOT`) et n'est jamais copiée : elle permettrait de créer un certificat reconnu par la machine pour n'importe quel site.
- **Clé lisible par le conteneur** : `task cert` la rend lisible par tous (`chmod 644`, sauf sous Windows). Sous Linux, le conteneur (utilisateur 101) ne lirait pas une clé en 0600 appartenant au développeur ; Docker Desktop pour macOS, lui, la présente comme appartenant au conteneur. Cette clé ne protège que `localhost` sur ce poste.
- **CI sans mkcert** : GitHub Actions définit `CI=true`. `task cert` ne fait alors rien, et le conteneur web crée son certificat autosigné ; les parcours Playwright l'acceptent (`ignoreHTTPSErrors`).
- **Options écartées.**
  - Garder le certificat autosigné : avertissement à chaque nouveau navigateur.
  - Ajouter soi-même le certificat autosigné au trousseau : à refaire à chaque certificat, et différent sur chaque système.
  - Un vrai domaine avec Let's Encrypt : demande un nom public et un réseau ; c'est le sujet de la mise en ligne (Phase 2B).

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
| Routes publiques au gateway | `OPTIONS` (CORS), `/api/v1/auth/**`, `/api/v1/health`, `/api/v1/platform/info`, `/api/v1/glossary`, `/api/v1/{market,ai,risk-lab}/health`, `/api/v1/market/public/**` (places de la carte de la page d'accueil, sans aucun prix, ADR-013 D4), `/ws/**` (authentification sur la trame STOMP `CONNECT`, ADR-002 D4) |
| Toutes les autres routes | JWT valide exigé (signature via JWKS, `iss`, `aud`, expiration) ; sinon **401** |
| Défense en profondeur | `core-api` et chaque service Python **revérifient** le JWT ; chaque service Python protège par défaut toutes ses routes sauf `/health` |
| Rate limiting (Redis) | routes qui vérifient un mot de passe ou envoient un e-mail (`login`, `login/totp`, `register`, `password-reset/**`, `email-verification/**`, `invitations/**`) : **30 requêtes par minute et par adresse IP** (rafale de 30) ; toutes les autres, dont `/auth/refresh` et `/auth/logout` : 20 requêtes par seconde (rafale de 80, voir §9) par utilisateur, ou par adresse IP sans jeton, quota commun aux quatre services ; au-delà : **429** avec `Retry-After` (voir §9) |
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

### Rafale du quota par utilisateur : 40 → 80 (29/10/2026, décision de l'utilisateur)

- **Constat** : depuis le tableau de bord personnalisé (UI-02), un chargement de page coûte environ 20 requêtes (barre du haut, bandeau des cours, widgets) ; deux rechargements rapides d'un même utilisateur dépassaient la rafale de 40 et recevaient des 429 (l'interface les réessaie, mais la console les montre).
- **Décision** : la rafale passe à 80, de quoi couvrir deux chargements complets ; le **débit soutenu reste de 20 requêtes par seconde** par utilisateur (c'est lui qui protège contre l'abus), et le quota d'authentification (30 par minute et par adresse IP) ne change pas.
- Écartés : garder 40 et ne charger les widgets qu'une fois visibles (marge trop faible, plus de travail) ; garder 40 et tolérer les erreurs en console (contraire à la règle d'or 16).

| Sujet | Décision | Raison |
|---|---|---|
| Quota des routes d'authentification | 30 par minute et par IP, **seulement** sur les routes qui vérifient un mot de passe ou envoient un e-mail ; prévu à l'origine : 10 par minute sur tout `/api/v1/auth/**` | constaté pendant les tests de bout en bout : chaque chargement de page appelle `/auth/refresh`, et une classe derrière le NAT de l'école partage une seule adresse IP. Le verrouillage après 5 échecs protège chaque compte ; le cookie de rafraîchissement (256 bits) ne se devine pas |
| Indice de session | clé `floorlight.session` dans `localStorage` (« une session a été ouverte ici »), posée à la connexion, retirée à la déconnexion ; sans elle, l'interface n'appelle pas `/auth/refresh` | le cookie est `HttpOnly` : l'interface ne peut pas savoir s'il existe ; sans indice, chaque visiteur anonyme déclenchait un 401 inutile. L'indice ne contient rien de secret |
| Rafraîchissement entre onglets | un seul renouvellement à la fois, dans l'onglet et entre onglets (verrou Web Locks) ; complété le 28/10/2026 (§10) : le résultat est partagé entre onglets | sinon deux onglets présenteraient le même cookie : le serveur y verrait une réutilisation et révoquerait la session |
| En-têtes de sécurité du gateway | ceux de Spring Security (sur toutes les réponses, y compris 401, 404, 429, 503) remplacent le filtre `SecureHeaders` ; `X-XSS-Protection: 0` (recommandation OWASP), CSP de l'API `default-src 'none'` | un filtre de route ne s'applique pas à une réponse produite avant le routage |
| JWKS injoignable | gateway et services Python répondent **503** `AUTHENTICATION_UNAVAILABLE`, pas 401 | un jeton valide ne doit pas faire déconnecter l'utilisateur pendant une panne de core-api |
| Erreurs | Problem Details partout, y compris le 503 « service indisponible » du gateway (avec `instance` = chemin) ; le contrat OpenAPI décrit chaque 4xx/5xx avec le schéma `ProblemDetail` | le client TypeScript généré connaît le vrai format des erreurs |
| Contrat OpenAPI | les champs des réponses sont obligatoires ; ceux qui peuvent valoir `null` le déclarent (`types = {"…", "null"}`) | types TypeScript exacts (`email: string \| null`), sans vérifications inutiles dans l'interface |
| Services Python | JWKS lu à la première requête, gardé 5 minutes, relu sur `kid` inconnu au plus toutes les 10 s, délai de 3 s ; un test parcourt toutes les routes et échoue si l'une n'est pas protégée | démarrage sans core-api ; aucune route oubliée en Phase 3 et suivantes |
| Tests de bout en bout | la structure de l'interface (clavier, affichage, barre latérale) est vérifiée avec une API simulée, à chaque CI ; les parcours réels (inscription → e-mail → connexion → profil → déconnexion, administration, audit) tournent sur la plateforme démarrée (`task test:e2e:stack`) | sur la plateforme réelle, chaque test de structure demanderait une vraie connexion, au-delà du quota par adresse IP |

## 10. Rafraîchissements simultanés : un seul dans le navigateur, fenêtre de grâce sur le serveur (28/10/2026)

**Contexte.** Problème ouvert n° 6 de la Phase 3 : deux rechargements de page à moins de 50 ms fermaient la session.

1. Le premier chargement envoie `POST /auth/refresh` ; le serveur fait la rotation et répond avec le nouveau cookie.
2. Le second rechargement coupe la page avant que la réponse n'arrive : le navigateur ne pose jamais le nouveau cookie.
3. Le second chargement présente donc l'ancien cookie. La rotation stricte y voit une réutilisation (vol probable) : toute la famille est révoquée, et l'utilisateur doit se reconnecter.

Le verrou Web Locks (§9) ne peut rien ici : la page qui tenait le verrou n'existe plus. Il ne supprimait pas non plus les requêtes en double entre onglets : le second onglet attendait le verrou, puis renouvelait à son tour.

**Options.**

| Option | Avantage | Inconvénient |
|---|---|---|
| A. Rotation stricte seule (avant) | détection immédiate d'un jeton volé | un double rechargement ou une coupure réseau ferme la session |
| B. Ne plus faire tourner le jeton | aucune course possible | un jeton volé reste utilisable 7 jours sans être détecté |
| C. **Rotation stricte avec fenêtre de grâce courte, et un seul renouvellement dans le navigateur** (retenue) | les doubles présentations légitimes passent ; un vol reste détecté au-delà de quelques secondes | un voleur qui rejoue le jeton dans les 10 s obtient la même paire que l'utilisateur |

**Décision (option C, choisie par l'utilisateur).**

- **Serveur.**
  - Le jeton remplacé garde la paire remise à sa rotation (jeton d'accès, échéance, nouveau jeton de rafraîchissement), **chiffrée en AES-GCM** comme l'e-mail (SEC-03), et l'identifiant de son successeur (migration `V6`).
  - Présenté de nouveau **moins de 10 s** après sa rotation, et si son successeur est encore actif, il rend **exactement la même paire** : ni nouvelle session, ni nouvelle ligne, ni alerte.
  - Après 10 s, c'est une réutilisation, comme avant : famille révoquée, ligne `REFRESH_TOKEN_REUSED` au journal d'audit.
  - Pas de fenêtre de grâce pour un jeton révoqué sans rotation (déconnexion, mot de passe changé, compte désactivé) : son successeur n'existe pas, ou il est révoqué.
  - Les requêtes simultanées avec le même cookie passent l'une après l'autre (ligne lue avec `SELECT … FOR UPDATE`) : la seconde trouve la paire déjà enregistrée.
  - La durée est un réglage nommé, `floorlight.identity.refresh-token-grace-period` (`REFRESH_TOKEN_GRACE_PERIOD`, 10 s par défaut), borné entre 0 et 1 minute : une fenêtre plus longue affaiblirait la détection d'un vol.
  - La paire gardée est effacée chaque minute, une fois la fenêtre passée (`IssuedPairPurge`).
- **Navigateur.**
  - Un seul renouvellement à la fois, y compris entre onglets : le verrou Web Locks (`floorlight-session-refresh`) désigne l'onglet qui renouvelle.
  - Cet onglet annonce le résultat aux autres par `BroadcastChannel` **avant de rendre le verrou**. Un onglet qui trouve le verrou pris attend ce résultat au lieu d'envoyer sa propre requête.
  - Si l'onglet qui renouvelait disparaît sans rien annoncer (fermé ou rechargé), l'onglet suivant attend au plus 1 s puis renouvelle lui-même. S'il annonce « aucune réponse du serveur », l'onglet suivant essaie aussitôt.
  - **Repli sûr** : sans Web Locks, chaque onglet renouvelle de son côté ; sans `BroadcastChannel`, les onglets renouvellent l'un après l'autre. Dans les deux cas, la fenêtre de grâce du serveur garde la session ouverte.
  - Le jeton d'accès ne passe que d'un onglet à un autre de la même origine, en mémoire : il n'est jamais écrit dans `localStorage` (§1).

**Preuves.**

- `RefreshTokenTest` : la fenêtre à 9,999 s et à 10 s, jeton révoqué sans rotation, paire effacée, aucun jeton dans `toString`.
- `RefreshGracePeriodIntegrationTest` :
  - ancien jeton présenté deux fois dans la fenêtre : même paire, aucune nouvelle ligne, aucune alerte ;
  - après 10 s : 401, famille révoquée, une ligne `REFRESH_TOKEN_REUSED` ;
  - 4 rafraîchissements simultanés : même paire pour tous, un seul successeur ;
  - après une déconnexion, pas de fenêtre de grâce ;
  - paire chiffrée en base, effacée après la fenêtre.
- `session-refresh.test.ts` : deux onglets, une seule requête et le jeton partagé ; refus partagé ; aucune réponse ; onglet disparu ; repli sans Web Locks.
- Parcours réel `e2e/session-refresh.spec.ts` :
  - deux rechargements à 20 ms d'intervalle : la session reste ouverte ;
  - rafraîchissement coupé (le serveur a fait la rotation, le navigateur garde l'ancien cookie) : la session reste ouverte ;
  - deux onglets ouverts en même temps : une seule requête de rafraîchissement.

  Les trois parcours échouaient avant la correction.

**Conséquences.**

- Un jeton volé et rejoué dans les 10 s qui suivent une rotation donne la même paire que l'utilisateur. Le premier renouvellement suivant, par l'un ou l'autre, fait tourner le jeton ; l'autre est alors détecté et la session fermée.
- La base garde, chiffré et pendant 10 s à 1 minute, un jeton de session utilisable : c'est le prix de « la même paire ». Le stocker en clair, ou en émettre une nouvelle à chaque présentation, a été écarté.

