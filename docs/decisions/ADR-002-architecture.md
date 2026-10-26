# ADR-002 — Architecture : un cœur Java modulaire, trois services Python de calcul, un gateway

- **Statut :** accepté le 26/10/2026 (D6, D7 et D8 compris)
- **Date :** 26/10/2026
- **Exigences concernées :** toutes, en particulier NFR-01, NFR-05, NFR-07, SEC-04, SEC-06, UI-09, TRD-02
- **Documents liés :** [`docs/architecture.md`](../architecture.md) (diagrammes), [`docs/modele-de-donnees.md`](../modele-de-donnees.md), [ADR-001](ADR-001-stack.md)

---

## 1. Contexte

- Le sujet couvre 150 exigences dans deux mondes très différents :
  - un monde **transactionnel** (comptes, ordres, argent virtuel, sécurité, audit) où la cohérence des données est critique ;
  - un monde **calcul scientifique et IA** (modèles stochastiques, backtesting, ML, RL, NLP, XAI, stress testing, actuariat) dont l'écosystème de référence est Python (scikit-learn, PyTorch, SHAP, chainladder, Stable-Baselines3…).
- L'équipe est composée d'étudiants : chacun doit pouvoir lire et expliquer n'importe quelle partie devant le jury.
- `CLAUDE.md` §4-5 fixe déjà les briques (Spring Boot, FastAPI, PostgreSQL, Redis, MLflow) ; cet ADR fixe **comment elles s'assemblent**.

## 2. Options étudiées

| Option | Avantages | Inconvénients |
|---|---|---|
| **A. Monolithe unique Spring Boot** (ML en Java : DJL, Smile, Tribuo) | un seul déploiement, transactions simples | SHAP, LIME, chainladder, Stable-Baselines3, FinBERT n'ont pas d'équivalent Java mûr → le cœur IA du sujet serait affaibli |
| **B. Microservices fins** (un service par module : identité, ordres, portefeuille, risque, formation…) | indépendance totale des équipes | l'argent traverse plusieurs services → transactions distribuées (saga), 10+ déploiements, complexité disproportionnée pour un projet étudiant |
| **C. Hybride** : un **monolithe modulaire** Java (Spring Modulith) pour le transactionnel + **3 services Python** découpés par type de calcul + **1 gateway** | cohérence forte là où il y a de l'argent, meilleur outil pour chaque calcul, frontières de modules vérifiées par des tests | deux langages, contrats d'API à maintenir entre services |

## 3. Décision : option C

### D1 — Découpage

| Service | Rôle | Pourquoi séparé |
|---|---|---|
| `gateway` | seule porte d'entrée : routage, JWT, rate limiting, CORS, correlation-id | un seul point à sécuriser et à observer |
| `core-api` | identité, ordres, portefeuilles, risque, formation, concours, administration, audit, WebSocket | tout ce qui touche à l'argent virtuel et aux comptes reste dans **une seule base transactionnelle** |
| `market-engine` | génération des prix (3 modes), historique, bougies, indicateurs, **modèle d'exécution**, backtesting, actualités, macro | calcul numérique (NumPy) + boucle temps réel |
| `ai-service` | prédiction, recommandations, anomalies, sentiment, agent RL, XAI | dépendances lourdes (PyTorch, Transformers) isolées |
| `risk-lab` | stress testing bancaire, actuariat, XAI | domaine indépendant du trading, réservé aux rôles `ANALYST` et `ADMIN` |

Dans `core-api`, chaque module de `CLAUDE.md` §6 est un module Spring Modulith ; un module n'utilise un autre module que par son **API publique** (package racine du module) ou par **événement**. `ApplicationModules.verify()` et ArchUnit font échouer le build sinon.

### D2 — Routage au gateway

| Préfixe public | Service cible |
|---|---|
| `/api/v1/market/**` | `market-engine` |
| `/api/v1/ai/**` | `ai-service` |
| `/api/v1/risk-lab/**` | `risk-lab` |
| `/api/v1/**` (tout le reste : `orders`, `portfolios`, `courses`…) | `core-api` |
| `/ws/**` | `core-api` (WebSocket STOMP) |
| `/internal/**` | **refusé** (404) — réservé aux appels entre services sur le réseau Docker |

Le préfixe n'est pas retiré : chaque service connaît ses propres chemins, ce qui garde l'OpenAPI généré identique aux URL publiques.

### D3 — Authentification et autorisation

1. `core-api` (module `identity`) émet un **JWT d'accès court** (15 min) signé par **clé asymétrique** (ES256) et un **refresh token opaque rotatif** en cookie `httpOnly; Secure; SameSite=Strict; Path=/api/v1/auth`, stocké haché en base.
2. La clé publique est exposée en JWKS sur `GET /internal/v1/auth/jwks`.
3. Le gateway vérifie signature et expiration sur toutes les routes sauf la liste publique (`auth/login`, `auth/register`, `auth/refresh`, `auth/password-reset`, `health`), puis transmet l'en-tête `Authorization`.
4. **Chaque service revérifie le JWT** (défense en profondeur) et applique les permissions : `@PreAuthorize` côté Java, dépendance FastAPI `require_permission(...)` côté Python.
5. Le JWT ne contient **aucune donnée personnelle** (SEC-05) : `sub` (UUID), `roles`, `permissions`, `accountType`, `jti`, `exp`.

Pourquoi l'asymétrique : seul `core-api` peut signer ; le gateway et les services Python ne détiennent que la clé publique.

### D4 — WebSocket

- Le navigateur ne peut pas ajouter d'en-tête `Authorization` à la poignée de main WebSocket, et un jeton dans l'URL finirait dans les logs.
- Donc : la poignée de main `/ws` passe le gateway (contrôle d'origine, rate limiting) ; **l'authentification se fait sur la trame STOMP `CONNECT`** (jeton dans l'en-tête de trame), vérifiée par un `ChannelInterceptor` de `core-api`.
- Abonnements : `/topic/quotes/<SYMBOL>` pour tout utilisateur connecté ; `/user/queue/**` (ordres, alertes, jobs) uniquement pour son propriétaire.

### D5 — Prix en temps réel (détail : `architecture.md` §4)

- `market-engine` publie chaque tick sur Redis pub/sub `market.ticks.<SYMBOL>` et écrit le dernier prix dans la clé `quote:latest:<SYMBOL>`.
- `core-api` s'abonne au motif `market.ticks.*`, met à jour son cache, évalue les ordres en attente et pousse vers `/topic/quotes/<SYMBOL>` en **limitant le débit** (4 messages/s par symbole au plus) pour le navigateur.
- Redis pub/sub ne garde rien : au redémarrage, `core-api` relit les clés `quote:latest:*`. Limite assumée : un ordre en attente est évalué sur les ticks reçus ; un tick perdu pendant un redémarrage n'est pas rejoué.

### D6 — L'argent : cohérence forte, effets secondaires par événements

- Exécuter un ordre = enregistrer l'exécution **et** mettre à jour liquidités et position **dans la même transaction PostgreSQL**. Le module `trading` appelle donc **directement l'API publique** du module `portfolio` (`PortfolioLedger`), avec verrou pessimiste (`SELECT … FOR UPDATE`) sur le portefeuille. Aucune double dépense possible (SEC-04).
- Ensuite seulement, l'événement `OrderExecuted` est publié (registre de publication Spring Modulith = outbox en base, livraison au moins une fois) et consommé par `audit`, `challenges`, `risk` (vue post-trade RSK-04) et le push WebSocket.
- Le portefeuille n'est donc pas mis à jour par l'événement mais dans la transaction de l'ordre : un événement traité après le commit ne garantit pas l'atomicité exigée par SEC-04. (`CLAUDE.md` §5 a été aligné.)

### D7 — Un seul modèle d'exécution (TRD-02, CLAUDE.md §9)

- Le modèle d'exécution (spread, frais, slippage selon taille et liquidité, horaires de séance, exécution partielle) est écrit **une seule fois**, en Python, dans un petit paquet partagé `libs/execution-model/` (fonctions pures, `Decimal`).
- Il est utilisé :
  - par `market-engine` pour le **backtesting** et pour le **trading manuel** via `POST /internal/v1/executions/simulate`, appelé par `core-api` à chaque exécution (calcul pur, sans état ; `core-api` enregistre le résultat dans sa transaction) ;
  - par `ai-service` **en local** dans l'environnement Gymnasium de l'agent (des millions de pas : un appel HTTP par pas serait trop lent).
- Paramètres versionnés, possédés par `market-engine` (ADM-06) ; chaque backtest et chaque entraînement d'agent enregistre la version utilisée.
- Option écartée : deux implémentations (Java + Python) synchronisées par des cas de test communs — plus rapide côté ordres, mais deux codes à garder identiques.
- Conséquence : sans `market-engine`, pas d'exécution. C'est cohérent (sans lui il n'y a déjà plus de prix) ; Resilience4j renvoie alors un refus clair : « Service d'exécution indisponible, réessayez dans un instant ».
- Le dossier `libs/` est ajouté à l'arborescence (`CLAUDE.md` §6 a été aligné).

### D8 — Calculs longs (backtest, entraînement, stress test, provisionnement)

- Même contrat dans les trois services Python : `POST` → `202 Accepted` + `{ "jobId": … }` + en-tête `Location: /api/v1/<service>/jobs/{jobId}` ; `GET /jobs/{jobId}` ; `POST /jobs/{jobId}/cancel`.
- Chaque service a une table `jobs` dans **son** schéma et un **processus worker** séparé (même image Docker, autre commande) qui prend les jobs avec `SELECT … FOR UPDATE SKIP LOCKED`.
- Le worker écrit la progression en base et la publie sur Redis `jobs.events` ; `core-api` la relaie au propriétaire sur `/user/queue/jobs`.
- Un job `RUNNING` sans battement de cœur depuis 2 minutes passe en `FAILED` (« interrompu ») et peut être relancé.
- Pourquoi pas Celery : la table `jobs` donne persistance, historique et audit sans nouveau composant, et se lit en 50 lignes.
- **« Mes analyses » (UI-09)** : le frontend interroge les trois services en parallèle et fusionne les listes. Option écartée pour l'instant : un index central dans `core-api` (à reconsidérer si la fusion côté client devient lente).

### D9 — Données

- Un schéma PostgreSQL par service (`core`, `market`, `ai`, `risklab`) **et un rôle PostgreSQL par service** qui n'a de droits que sur son schéma : l'interdiction des jointures entre schémas est garantie par la base, pas seulement par la discipline.
- Références entre services : identifiants (UUID ou symbole) stockés comme simples colonnes, sans clé étrangère.
- Redis : `market.ticks.*`, `quote:latest:*`, `jobs.events`, compteurs de rate limiting, caches ; préfixe de clé par service.

### D10 — Communication entre services

- REST JSON synchrone sur le réseau Docker interne, sous `/internal/v1/**`.
- Délais : connexion 2 s, lecture 5 s par défaut ; tout ce qui dépasse devient un job (D8).
- Côté Java : Resilience4j (timeout, retry sur les `GET` uniquement, circuit breaker). Côté Python : `httpx` avec timeouts et retries limités aux lectures.
- Appel au nom d'un utilisateur : le JWT de l'utilisateur est propagé. Appel technique (worker) : jeton de service `INTERNAL_API_TOKEN` (variable d'environnement).

### D11 — Observabilité

- Le gateway crée `X-Correlation-Id` s'il est absent ; il est propagé dans les en-têtes HTTP, les messages Redis, les jobs et chaque ligne de log JSON.
- Métriques Prometheus (`/actuator/prometheus`, `/metrics`), tableaux Grafana, healthchecks Docker sur chaque conteneur.

### D12 — Échelle visée

- Une instance par service (usage pédagogique : quelques dizaines d'utilisateurs simultanés).
- Le broker STOMP de `core-api` est en mémoire ; passer à plusieurs instances demanderait un relais (RabbitMQ) — hors périmètre, noté ici.

## 4. Conséquences

**Positives**
- L'argent reste dans une seule base transactionnelle : simple à tester et à défendre.
- Chaque calcul utilise la bibliothèque de référence de son domaine.
- Les frontières sont vérifiées automatiquement (Spring Modulith, ArchUnit, rôles PostgreSQL).
- Un seul modèle d'exécution : un backtest et un ordre manuel donnent le même prix d'exécution.

**Négatives et parades**
- Deux langages → contrats OpenAPI générés, client TypeScript généré, tests de contrat.
- 5 services + 6 composants d'infrastructure → `task up` démarre tout ; healthchecks partout.
- Images Python lourdes (PyTorch, Transformers) → images multi-stage, PyTorch CPU uniquement.
- Docker Desktop doit disposer d'au moins 10 Go de mémoire (voir journal de bord).

## 5. Validation

Décision acceptée le 26/10/2026, y compris :
1. D6 — mise à jour du portefeuille dans la même transaction que l'ordre ;
2. D7 — modèle d'exécution unique en Python dans `libs/` ;
3. D8 — calculs longs gérés par une table `jobs` PostgreSQL et un worker, sans Celery ; « Mes analyses » agrégé côté frontend.

`CLAUDE.md` (§5, §6, §9) et `PROMPTS.md` (phases 4 et 5) ont été alignés.
