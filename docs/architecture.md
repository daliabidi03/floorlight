# Architecture — Floorlight

> Vue d'ensemble pour l'équipe et le jury. Les choix sont justifiés dans [ADR-002](decisions/ADR-002-architecture.md) ; les versions sont figées dans [ADR-001](decisions/ADR-001-stack.md) ; les tables sont décrites dans [`modele-de-donnees.md`](modele-de-donnees.md).
>
> Les diagrammes suivent le modèle **C4** (Contexte → Conteneurs → Composants) et sont écrits en Mermaid : ils s'affichent directement sur GitHub et dans VS Code.

---

## 1. En une phrase

Le navigateur parle uniquement au **gateway** ; derrière lui, un cœur **Java** gère tout ce qui touche aux comptes et à l'argent virtuel, et trois services **Python** font les calculs (marché, IA, Risk Lab). Les prix circulent en temps réel par **Redis**, les calculs longs passent par des **jobs**.

---

## 2. C4 niveau 1 — Contexte

Qui utilise le système, et avec quels systèmes externes il échange.

```mermaid
flowchart TB
    classDef person fill:#08427b,stroke:#052e56,color:#ffffff
    classDef system fill:#1168bd,stroke:#0b4884,color:#ffffff
    classDef external fill:#8a8a8a,stroke:#5e5e5e,color:#ffffff

    novice["Trader débutant<br/>[Personne · rôle TRADER]<br/>Apprend et s'exerce, guidé à chaque écran"]:::person
    pro["Trader professionnel<br/>[Personne · rôle TRADER]<br/>S'entraîne, avec les raccourcis clavier"]:::person
    instructor["Formateur<br/>[Personne · rôle INSTRUCTOR]<br/>Gère contenus, quiz et concours"]:::person
    analyst["Analyste risque<br/>[Personne · rôle ANALYST]<br/>Stress tests bancaires et actuariat"]:::person
    admin["Administrateur<br/>[Personne · rôle ADMIN]<br/>Gère comptes, données, modèles, paramètres"]:::person

    platform["Floorlight<br/>[Système logiciel · simulateur de salle de marché]<br/>Trading virtuel multi-actifs, risque, formation, IA,<br/>stress testing bancaire, XAI, actuariat"]:::system

    provider["Fournisseur de données de marché gratuit<br/>[Système externe]<br/>Cotations en réel différé et historique"]:::external
    rss["Flux d'actualités financières<br/>[Système externe · RSS]"]:::external
    macro["Sources macroéconomiques et bancaires<br/>[Système externe]<br/>BRI, OCDE, BCE (SDMX, sans clé) ; rapports annuels des banques"]:::external
    filings["Rapports annuels des sociétés<br/>[Système externe]<br/>SEC EDGAR, filings.xbrl.org (XBRL, sans clé)"]:::external
    datasets["Jeux de données et modèles publics<br/>[Système externe]<br/>OpenML freMTPL2, Hugging Face FinBERT"]:::external
    mail["Serveur e-mail<br/>[Système externe · SMTP]<br/>Mailpit en développement"]:::external
    identity["Fournisseurs d'identité<br/>[Système externe · OpenID Connect]<br/>Google, Microsoft (Apple préparé) ;<br/>faux fournisseur oidc-fake en développement"]:::external

    novice -- "suit des leçons, passe des ordres" --> platform
    pro -- "trade, backteste, consulte l'IA" --> platform
    instructor -- "publie des parcours, crée des concours" --> platform
    analyst -- "lance des stress tests, tarifie" --> platform
    admin -- "administre et supervise" --> platform

    platform -- "récupère cotations et historique" --> provider
    platform -- "lit titres, sources, dates, liens" --> rss
    platform -- "importe séries et indicateurs" --> macro
    platform -- "lit les comptes annuels" --> filings
    platform -- "télécharge à l'installation" --> datasets
    platform -- "envoie vérifications, liaisons et alertes de sécurité" --> mail
    platform -- "connexion code + PKCE, vérifie le jeton d'identité" --> identity
```

Les comptes sont soit **collaborateurs**, soit **clients** de l'expert financier (CTX-01) ; ce type de compte s'ajoute au rôle.

---

## 3. C4 niveau 2 — Conteneurs

```mermaid
flowchart TB
    classDef person fill:#08427b,stroke:#052e56,color:#ffffff
    classDef container fill:#1168bd,stroke:#0b4884,color:#ffffff
    classDef store fill:#2f6f4f,stroke:#1f4a35,color:#ffffff
    classDef tool fill:#6b4f9e,stroke:#4a376d,color:#ffffff
    classDef external fill:#8a8a8a,stroke:#5e5e5e,color:#ffffff

    user["Utilisateur<br/>[Personne]"]:::person

    subgraph platform["Floorlight"]
        web["web<br/>[React + TypeScript, servi par Nginx]<br/>Interface, graphiques, WebSocket"]:::container
        gateway["gateway<br/>[Spring Cloud Gateway]<br/>Routage, JWT, rate limiting, CORS, correlation-id"]:::container
        core["core-api<br/>[Java · Spring Boot · Spring Modulith]<br/>Identité, ordres, portefeuilles, risque,<br/>formation, concours, admin, audit, WebSocket"]:::container
        market["market-engine<br/>[Python · FastAPI + workers]<br/>Prix 3 modes (worker market-feed), historique,<br/>indicateurs, fondamentaux, modèle d'exécution,<br/>backtesting et trading de paires (worker market-jobs, Phases 5 et 6),<br/>actualités (worker news-feed, toutes les 15 min),<br/>courbes de taux et indicateurs officiels (worker official-data, toutes les heures)"]:::container
        ai["ai-service<br/>[Python · FastAPI + worker ai-jobs]<br/>Prédiction de tendance expliquée (Phase 7a),<br/>entraînements suivis dans MLflow (worker ai-jobs) ;<br/>à venir : recommandations, anomalies, sentiment, agent RL"]:::container
        risklab["risk-lab<br/>[Python · FastAPI + worker]<br/>Stress testing bancaire, actuariat, XAI"]:::container
        postgres[("PostgreSQL<br/>[schémas core, market, ai, risklab]")]:::store
        redis[("Redis<br/>[ticks, dernier prix, jobs.events,<br/>cache, rate limiting]")]:::store
        mlflow["MLflow<br/>[suivi des entraînements,<br/>registre des modèles]"]:::tool
        monitoring["Prometheus + Grafana<br/>[métriques et supervision]"]:::tool
    end

    provider["Fournisseur de données de marché"]:::external
    rss["Flux RSS"]:::external
    smtp["Serveur e-mail"]:::external

    user -- "HTTPS" --> web
    web -- "REST JSON + WebSocket STOMP" --> gateway
    gateway -- "/api/v1/** et /ws/**" --> core
    gateway -- "/api/v1/market/**" --> market
    gateway -- "/api/v1/ai/**" --> ai
    gateway -- "/api/v1/risk-lab/**" --> risklab
    gateway -. "compteurs de rate limiting" .-> redis

    market -- "PUBLISH market.ticks.SYMBOL" --> redis
    redis -- "abonnement market.ticks.* et jobs.events" --> core
    core -- "simule une exécution · REST interne" --> market
    ai -- "historique et actualités · REST interne" --> market
    ai -- "PUBLISH jobs.events" --> redis
    risklab -- "PUBLISH jobs.events" --> redis

    core -- "schéma core" --> postgres
    market -- "schéma market" --> postgres
    ai -- "schéma ai" --> postgres
    risklab -- "schéma risklab" --> postgres

    ai -- "runs, métriques, modèles" --> mlflow
    risklab -- "runs, métriques, modèles" --> mlflow
    monitoring -. "collecte /metrics" .-> core

    market -- "réel différé" --> provider
    market -- "actualités" --> rss
    core -- "SMTP" --> smtp
```

### Responsabilités et données

| Conteneur | Fait | Ne fait pas | Données possédées |
|---|---|---|---|
| `web` | affichage, saisie, graphiques, abonnement WebSocket | aucune règle métier, aucun calcul financier | — |
| `gateway` | routage, vérification JWT, rate limiting, CORS, en-têtes de sécurité, correlation-id | aucune logique métier | compteurs Redis |
| `core-api` | comptes, rôles, ordres, portefeuilles, risque pré/post-trade, formation, concours, administration, audit chaîné, WebSocket | génération de prix, ML | schéma `core` (exécutions et journal d'audit partitionnés par mois, ADR-018) |
| `market-engine` | prix (Simulé, Rejeu, Réel différé), bougies, indicateurs, fondamentaux, actualités, macro, **modèle d'exécution unique**, backtesting, laboratoire des stratégies avancées (Black-Scholes, ADR-024), parties de scénarios de marché (ADR-025) | gestion des comptes, argent des utilisateurs | schéma `market` (bougies partitionnées par année puis par mois, ADR-018) |
| `ai-service` | prédiction, recommandations, anomalies, sentiment, agent RL, explications XAI | exécution réelle des ordres (il recommande, l'utilisateur confirme) | schéma `ai` |
| `risk-lab` | banques, scénarios, modèles satellites, résultats de stress test, tarification, provisionnement, XAI | trading | schéma `risklab` |

### Ports prévus en développement

Seuls l'interface, le gateway et les outils de développement sont exposés sur la machine ; les services ne sont joignables que sur le réseau Docker.

| Conteneur | Port interne | Sur la machine |
|---|---|---|
| `web` (Nginx : interface + relais `/api` et `/ws` vers le gateway) | 8080 | **5173** |
| interface en développement (`task dev:web`, Vite) | — | **5174** |
| `gateway` (actuator sur 8090, interne) | 8080 | **8080** |
| `core-api` | 8081 | non exposé |
| `market-engine` · `ai-service` · `risk-lab` | 8000 | non exposés |
| `postgres` · `redis` | 5432 · 6379 | non exposés (`docker compose exec`) |
| `mlflow` · `mailpit` · `grafana` · `prometheus` | 5000 · 8025 · 3000 · 9090 | 5050 · 8025 · 3000 · 9090 |
| `oidc-fake` (faux fournisseur OpenID Connect, développement et tests, ADR-051 D5) | 9400 | **9400** (127.0.0.1) |

Le navigateur charge l'interface et appelle l'API **sur la même origine** : Nginx (ou Vite en développement) relaie `/api` et `/ws` au gateway, sans logique (ADR-004 §3).

Nginx résout le nom `gateway` **pendant son fonctionnement**, par le DNS de Docker (`resolver`, adresse gardée 10 s), et non une seule fois au démarrage. Sans cela, un gateway reconstruit, donc à une nouvelle adresse, recevait des 502 jusqu'au redémarrage du conteneur web (constaté le 29/10/2026). `task test:e2e:gateway` reconstruit le gateway à une autre adresse et vérifie qu'aucune requête ne reçoit de 502 une fois cette durée passée. Il tourne en CI après les parcours réels.

---

## 4. Flux des prix (temps réel, Phase 3 — ADR-007 D5 à D7)

```mermaid
sequenceDiagram
    autonumber
    participant F as market-feed (worker de market-engine)
    participant R as Redis
    participant C as core-api
    participant G as Nginx + gateway
    participant B as Navigateur

    B->>G: WebSocket /ws (poignée de main publique, origine contrôlée)
    G->>C: relaie la connexion
    B->>C: STOMP CONNECT, Authorization: Bearer jeton d'accès
    C->>C: vérifie le jeton (ES256, iss, aud, dates)
    B->>C: SUBSCRIBE /topic/quotes/EURUSD
    C->>C: permission market:read et destination permise ?
    loop à chaque tick (1 s par défaut), pour chaque instrument dont la place est en séance
        F->>F: nouveau prix : modèle (Simulé), rejeu ou fournisseur, chocs corrélés (Cholesky)
        F->>R: SET quote:latest:EURUSD
        F->>R: PUBLISH market.ticks.EURUSD : prix, séance, volume, séquence, generatedAt et quotedAt UTC, source
        R-->>C: message reçu par l'abonnement market.ticks.*
        C->>C: met à jour le cache (cotation plus récente seulement)
        Note over C: Phase 4 : évalue ici les ordres en attente, stop-loss, take-profit
        C-->>B: STOMP /topic/quotes/EURUSD, au plus 4 messages par seconde
        B->>B: bandeau des cotations, écran Marchés, fiche actif, flash du prix
    end
    F->>R: toutes les 5 s, PUBLISH market.status : mode, horaires, battement de cœur
    R-->>C: market.status
    C-->>B: STOMP /topic/market-status : badge Simulé, Rejeu, Réel différé ou Prix figés
    Note over F,B: NFR-01 : moins d'1 seconde entre la génération et l'affichage (mesuré : 14 à 28 ms en local)
```

- Au démarrage, core-api relit les clés `quote:latest:*` : Redis pub/sub ne garde pas les messages publiés.
- Lot B (ADR-053) : chaque vraie cotation est aussi écrite dans `quote:real:<SYMBOLE>`, jamais une cotation simulée. Au démarrage du fil, un instrument qui a une source reprend ce dernier vrai cours (sinon la dernière journée réelle en base), jamais un prix simulé ; si sa source se tait, ce cours est republié une fois avec `feedInterruptedSince` (« fil interrompu »). L'état publié (`market:status`) donne, pour chaque fournisseur, ses instruments couverts, ses vrais cours et les symboles qu'il ne connaît pas.
- Le navigateur charge d'abord la photo des dernières cotations (`GET /api/v1/quotes`), puis suit les mouvements par WebSocket.
- Une connexion dont le jeton expire est fermée. L'interface se reconnecte 30 s avant, avec un jeton renouvelé.
- Tranche 5c : un second processus du moteur, `news-feed` (même image, conteneur à part), lit toutes les 15 minutes les flux RSS configurés (`market.news_feeds`), enregistre titres, dates et liens dans `market.news_articles` et écrit son battement de cœur dans Redis (`news:status`, lu par la route d'état des actualités) et dans un fichier lu par la vérification de santé de Docker (ADR-004 §4 ter). Un flux en panne n'arrête ni les autres, ni l'API, ni le fil des prix (ADR-007 D16). Les adresses étant saisies par l'administrateur (ADM-02), chaque requête de `news-feed`, redirections comprises, est contrôlée avant de partir : nom public, résolu uniquement vers des adresses publiques. Elle ne peut joindre ni le réseau Docker ni les métadonnées de l'hébergeur (SSRF, ADR-007 D19).
- Étape 3 (ADR-014) : un troisième processus, `official-data` (même image, conteneur à part), relève toutes les heures les courbes de taux officielles du Trésor américain, de la BCE (courbe AAA) et de la Bundesbank, une question par source, les ajuste (Nelson-Siegel, F-MKT-04) et les enregistre dans `market.official_curves` avec l'heure du relevé. Le fil des prix lit la dernière courbe en base (fournisseur `OFFICIAL_CURVE`, sans appel réseau) et publie le prix des obligations avec la source `COMPUTED_FROM_CURVE`. Une source en panne laisse les autres ; sans nouvelle courbe, l'obligation garde son dernier prix calculé, daté (ADR-053 D1). Battement de cœur dans un fichier, lu par la vérification de santé de Docker.
- Étape 3c (ADR-014 D5) : le même processus relève aussi, chaque heure, le taux directeur de la Fed de New York et de la BCT, l'inflation de l'INS, la croissance et le chômage de la Tunisie à la Banque mondiale (dans `market.macro_indicators`) et les stocks de brut de l'EIA (`market.official_reports`). Une question par source ; une source en panne laisse les autres.
- Étape 3d (ADR-014 D6) : une fois par jour, `official-data` relit aussi six calendriers officiels (BEA, Eurostat, BNS en ICS ; FOMC, BCE, INS en page HTML) dans `market.economic_events`. La carte « Calendrier économique » de l'écran Marchés les affiche avec un compte à rebours calculé dans le navigateur, à la seconde quand la source publie l'heure.
- Étape 3e (ADR-014 D7) : une fois par semaine, `official-data` vérifie aussi les liens officiels des instruments (`market.link_checks`), après s'être assuré que le réseau répond. La même vérification sert à `task links:check` et au contrôle hebdomadaire de la CI (`liens-officiels.yml`).
- Étape 2c (UI-02) : le tableau de bord suit la valeur du portefeuille affiché à chaque cours d'un instrument détenu (relue au plus toutes les 2 s) ; sa variation du jour vient de la performance (relue chaque minute), le feu du portefeuille de `GET /api/v1/portfolios/{id}/risk-light` (relu chaque minute et après chaque ordre), les actualités de ses positions de `GET /api/v1/market/news?symbol=…&symbol=…` (ADR-013 D6 à D8).
- Étape 2b (EXT-11) : la page d'accueil, publique, lit `GET /api/v1/market/public/places` (seule route du moteur ouverte sans jeton au gateway) : ville, coordonnées, fuseau et état de la séance de chaque place, sans aucun prix. Un utilisateur connecté y ajoute la variation du jour de chaque instrument repère, par la photo des cotations puis le WebSocket (ADR-013 D4).
- Étape B (ADR-015) : la page d'accueil raconte « Comment fonctionne une salle de marché ». Ses démonstrations passent par des routes publiques déclarées une à une au gateway, sans état, sans donnée de personne et sans cours de fournisseur, à débit limité par adresse IP :
  - market-engine : `GET /api/v1/market/public/demo/price-path` (trajectoire GBM avec les paramètres du modèle de Coca-Cola), `POST /api/v1/market/public/demo/execution` (achat par le modèle d'exécution unique, puis bilan du portefeuille de démonstration), `GET /api/v1/market/public/pulse` et `GET /api/v1/market/public/sources` ;
  - core-api : `POST /api/v1/public/risk-preview` (VaR paramétrique et feu de risque d'une position, F-RSK-13), sous le préfixe `/api/v1/public/**` ouvert au gateway et dans core-api.

  Le **pouls** est lu par market-engine dans Prometheus (cotations reçues par seconde, compteur `floorlight.quotes.received` de core-api ; délais au 95e centile ; services en ligne), gardé 5 secondes. Prometheus en panne : chaque mesure reste vide, la page ne casse pas.
- Étape C : le tableau de bord lit `GET /api/v1/market/session-summary` (permission `market:read`) : places ouvertes et instruments négociables maintenant, comptés par le moteur avec la même règle que l'exécution des ordres (horaires imposés ou ignorés).
- Tranche 3 : `market-feed` agrège aussi les ticks en bougies (1 min, 5 min, 1 h, 1 jour) dans le schéma `market` (ADR-007 D8). En mode Rejeu historique, `market.status` porte en plus l'instant rejoué et la vitesse (ADR-007 D11).
- **Tranche 6, mode Réel différé (ADR-007 D17).**
  - `market-feed` demande à Yahoo Finance le cours de chaque instrument une fois par minute, à tour de rôle ; les obligations restent simulées.
  - Chaque cotation porte deux heures : `generatedAt`, la publication, qui ordonne les cotations ; `quotedAt`, l'instant du prix sur sa place (cours différé, ou instant rejoué en Rejeu), qui date les bougies.
  - Si le fournisseur ne répond plus (3 échecs) ou refuse (quota), le fil repasse en mode Simulé sans saut, et `market.status` donne la raison et l'heure du prochain essai. Le badge affiche « Simulé (repli) ».
- **Étape D, catalogue de 1 082 instruments (ADR-016).**
  - **Rafraîchissement par paliers (D10).** « Une fois par minute à tour de rôle » ne tient plus pour 1 000 instruments. `market-feed` pose deux sortes de questions à Yahoo, une toutes les 2 s, en alternance :
    - une question détaillée (graphique d'un instrument), pour l'instrument suivi le plus en retard ;
    - un lot (`spark`, 20 symboles au plus, dernier cours de 5 minutes), pour les plus en retard des autres.

    Paliers : instrument **suivi** relu toutes les 60 s, place ouverte toutes les 3 min, place fermée toutes les heures ; jamais relu d'abord. Le délai réel du fournisseur reste affiché sur chaque cotation (ADR-010 D4).
  - **Instruments suivis.** core-api publie toutes les 30 s dans Redis l'ensemble trié `market:watched-symbols` : symbole, et en score l'heure où il cesse d'être suivi (2 minutes plus tard). On y trouve les abonnements STOMP en cours (`/topic/quotes/<SYMBOL>`), les positions ouvertes et les ordres en attente. Chaque module y contribue par l'interface `WatchedSymbolSource`. `market-feed` relit l'ensemble toutes les 15 s et ignore les scores passés : un core-api arrêté ne fige rien.
  - **Écran Marchés.** Il lit `GET /api/v1/market/instruments/page` : filtres classe, place, secteur, devise et texte ; pages de 100 instruments ; options de chaque filtre avec leur nombre d'instruments. La liste est virtuelle : seules les lignes dessinées existent et suivent leurs cotations.
  - **Cotations ciblées (core-api).**
    - `GET /api/v1/quotes?symbol=…` : la photo des seules cotations demandées, 200 au plus.
    - `GET /api/v1/quotes/movers?count=` : les plus fortes variations du jour sur tout le catalogue, pour le tableau de bord.
  - Le bandeau ne fait défiler que les 62 instruments d'origine (`isFeatured`).
  - **Catalogue gardé par version (D11).** market-engine garde en mémoire, par processus, le catalogue actif, les comptes des filtres et la réponse JSON entière. Il les reconstruit quand la version change : nombre d'instruments et somme de leurs `version`, lus en une requête d'une ligne. Au 95e centile, le catalogue entier passe de 70 à 21 ms et une page de 85 à 20 ms (mesure locale, `api-latency.spec.ts`).
  - `market-feed` tourne avec `OPENBLAS_NUM_THREADS=1` (D11) : les threads d'OpenBLAS attendaient en boucle active entre deux petits calculs, à 7,2 s de processeur par seconde.
  - **Liens officiels.** `official-data` en vérifie au plus 120 par collecte horaire : les jamais vérifiés (sites des sociétés ajoutées), puis ceux dont le relevé a une semaine. Il signale qu'il est vivant après chaque lien, et la collecte des courbes n'est jamais bloquée longtemps.

### Changement de mode par l'administrateur, audité (tranche 3, ADR-007 D12)

```mermaid
sequenceDiagram
    autonumber
    participant B as Navigateur (administrateur)
    participant G as Gateway
    participant M as market-engine (API)
    participant DB as PostgreSQL (schéma market)
    participant F as market-feed (worker)
    participant C as core-api (module audit)

    B->>G: PUT /api/v1/market/engine-settings (mode, vitesse, date, version)
    G->>M: jeton vérifié, routé vers market-engine
    M->>M: permission simulation_settings:manage, règles (date dans l'historique…)
    M->>DB: une transaction : réglages (version + 1) et action dans audit_outbox
    M-->>B: 200 (ou 409 si les réglages ont changé entre-temps)
    F->>DB: chaque seconde : version des réglages
    F->>F: nouvelle version : arrête le fil en cours, démarre le fil du nouveau mode
    F-->>B: (via Redis et core-api) market.status : badge et horloge du rejeu
    F->>DB: toutes les 2 s : actions en attente
    F->>C: POST /internal/v1/audit-events, X-Internal-Token (réseau Docker)
    C->>C: jeton de service, action autorisée, événement jamais reçu ?
    C->>C: ligne chaînée dans core.audit_logs (même transaction que la trace de réception)
    C-->>F: 202 (ou 200 si déjà reçue)
    F->>DB: action marquée livrée
```

---

## 5. Flux d'un ordre

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant W as web
    participant G as gateway
    participant RK as core-api risk
    participant T as core-api trading
    participant P as core-api portfolio
    participant ME as market-engine
    participant DB as PostgreSQL core

    U->>W: remplit le ticket d'ordre
    W->>G: POST /api/v1/pre-trade-checks
    G->>RK: JWT vérifié, correlation-id ajouté
    RK->>P: lit liquidités, positions, limites
    RK->>ME: POST /internal/v1/risk/compare avec la composition avant et après l'ordre
    ME-->>RK: VaR, volatilité, exposition, concentration (ADR-012 D13)
    RK-->>W: score 0-100, VaR et exposition avant et après, 3 raisons, bloqué ou non
    W->>U: affiche le feu de risque RSK-01
    U->>W: confirme
    W->>G: POST /api/v1/orders avec en-tête Idempotency-Key
    G->>T: JWT vérifié
    T->>T: clé déjà vue ? alors renvoie la réponse enregistrée
    T->>RK: revérifie les limites, on ne fait jamais confiance à l'aperçu
    alt limite violée
        T-->>W: 422 avec les raisons en français simple
    else ordre accepté
        alt ordre au marché et séance ouverte
            T->>ME: POST /internal/v1/executions/simulate avec ordre et cotation
            ME-->>T: prix, quantité exécutée, frais, slippage
            T->>DB: BEGIN puis SELECT portefeuille FOR UPDATE
            T->>DB: INSERT ordre et exécutions
            T->>P: applyExecution : liquidités, position, prix moyen, P&L réalisé
            P->>DB: UPDATE positions, INSERT transactions
            T->>DB: COMMIT
            T-->>W: 201 ordre FILLED ou PARTIALLY_FILLED
            P--)RK: après le COMMIT, TradeRecorded vers le fil « risque après ordre » (ADR-012 D16)
            RK->>ME: POST /internal/v1/risk/compare : juste avant et juste après l'exécution
            RK->>DB: INSERT risk_snapshots (RSK-04)
            RK--)W: STOMP /user/queue/risk : la carte « Effet de vos derniers ordres » se relit
            T--)T: OrderExecuted vers audit chaîné, concours et défis
            T--)W: STOMP /user/queue/orders
        else ordre limite, stop, stop-limite ou séance fermée
            T->>P: réserve les liquidités
            T->>DB: INSERT ordre PENDING puis COMMIT
            T-->>W: 201 ordre PENDING, évalué ensuite à chaque tick
            T--)T: OrderPlaced vers audit chaîné
        end
    end
```

Garanties :
- **Atomicité** : exécution, liquidités et position sont écrites dans la même transaction (ADR-002 D6).
- **Pas de double dépense** : verrou `FOR UPDATE` sur le portefeuille ; deux ordres simultanés sont traités l'un après l'autre.
- **Pas de double soumission** : la clé d'idempotence est unique par utilisateur.
- **Même prix qu'en backtest** : le calcul d'exécution est celui de `libs/execution-model` (ADR-002 D7).

### Veille du risque : alertes par l'évolution des cours (RSK-04, ADR-012 D17)

```mermaid
sequenceDiagram
    autonumber
    participant S as core-api tâche planifiée
    participant RK as core-api risk, fil « risque après ordre »
    participant P as core-api portfolio
    participant ME as market-engine
    participant DB as PostgreSQL core
    participant W as web

    S->>RK: chaque minute, une veille au plus dans la file
    RK->>P: portefeuilles avec une position ouverte ; composition aux cours du moment
    RK->>DB: portefeuilles avec une alerte ouverte
    loop chaque lot de 10 portefeuilles (le lot suivant repasse en fin de file)
        RK->>ME: POST /internal/v1/risk/reports : VaR historique 95 % à 1 jour de tout le lot, clôtures lues une fois
        loop chaque portefeuille du lot
            RK->>RK: limites dépassées : instrument, classe, devise, VaR
            RK->>DB: ouvre, met à jour ou referme les alertes (une transaction)
            RK--)W: STOMP /user/queue/risk ALERT : notification et carte relue
        end
    end
```

Les mêmes contrôles ont lieu après chaque exécution mesurée, après un changement de limites et après une réinitialisation, sur le même fil.

---

## 6. Flux d'un job long (exemple : stress test)

Le même schéma sert au backtesting (`market-engine`), aux entraînements (`ai-service`), aux stress tests et au provisionnement (`risk-lab`).

```mermaid
sequenceDiagram
    autonumber
    actor U as Analyste
    participant W as web
    participant G as gateway
    participant API as risk-lab API
    participant DB as PostgreSQL risklab
    participant WK as risk-lab worker
    participant R as Redis
    participant C as core-api

    U->>W: clique sur Lancer le stress test
    W->>G: POST /api/v1/risk-lab/stress-tests avec banques, scénarios, modèle
    G->>API: JWT vérifié, correlation-id ajouté
    API->>API: vérifie la permission et valide les paramètres
    API->>DB: INSERT jobs, statut QUEUED
    API-->>W: 202 Accepted, jobId, en-tête Location
    WK->>DB: SELECT jobs FOR UPDATE SKIP LOCKED, statut RUNNING
    loop chaque étape du calcul
        WK->>DB: UPDATE progression et battement de cœur
        WK->>R: PUBLISH jobs.events avec jobId, ownerId, progression
        R-->>C: message reçu
        C-->>W: STOMP /user/queue/jobs, barre JobProgress
    end
    WK->>DB: INSERT résultats puis statut SUCCEEDED
    WK->>R: PUBLISH jobs.events avec statut SUCCEEDED
    C-->>W: notification Résultats prêts
    W->>G: GET /api/v1/risk-lab/stress-tests/ID/results
    Note over W,C: Sans WebSocket, le web interroge GET /api/v1/risk-lab/jobs/ID toutes les 2 secondes
```

- **Construit en Phase 5 pour les backtests** (ADR-021 D6) : paquet `libs/jobs` (table, worker, publication), worker `market-jobs` (même image que market-engine, conteneur à part), module `jobs` de core-api (abonnement Redis `jobs.events`, envoi sur `/user/queue/jobs`), composant `JobProgress` de l'interface. Le schéma ci-dessus vaut pour le stress test de la Phase 8, avec le même paquet. **Phase 7** : worker `ai-jobs` d'ai-service (entraînement de la prédiction de tendance, type `trend_training`, ADR-028 D2) ; il livre aussi le journal d'audit d'ai-service à core-api. Routes d'ai-service : `POST /api/v1/ai/trend-models/trainings` (202 et `Location`), `GET /api/v1/ai/jobs/{jobId}`, `POST /api/v1/ai/jobs/{jobId}/cancel`. Routes de market-engine : `POST /api/v1/market/backtests` (202 et en-tête `Location`), `GET /api/v1/market/jobs/{jobId}`, `POST /api/v1/market/jobs/{jobId}/cancel`, `GET /api/v1/market/backtests/{backtestId}` ; vérification des règles du constructeur, sans job : `POST /api/v1/market/strategy-rules/check` (ADR-021 D9) ; rapport PDF rédigé par market-engine (ReportLab), lu par l'écran « Mes analyses » : `GET /api/v1/market/backtests/{backtestId}/report.pdf` (ADR-021 D10). **Phase 6** : backtests de trading de paires par le même chemin (`POST /api/v1/market/pairs-backtests`, job de type `pairs_backtest`, `GET /api/v1/market/pairs-backtests/{pairsBacktestId}`, ADR-024 D4).
- Statuts d'un job : `QUEUED` → `RUNNING` → `SUCCEEDED` | `FAILED` | `CANCELLED`.
- Un job sans battement de cœur depuis 2 minutes passe en `FAILED` (« interrompu ») et peut être relancé.
- Annulation : immédiate pour un job en attente, au point d'avancement suivant pour un job en cours (`is_cancel_requested`).
- Chaque résultat est rouvrable et exportable depuis « Mes analyses » (UI-09).

### Jeux de données d'entraînement (étape 4, ADR-020)

Les modèles de l'IA (Phase 7), du stress testing (Phase 8) et de l'actuariat (Phase 9) s'entraînent sur des jeux réels, préparés hors de la plateforme :

```mermaid
flowchart LR
    S["Sources publiques<br/>Fed, BCE, FDIC, EBA, BCT,<br/>OpenML, CAS, Hugging Face"] -->|task data:ml download| R["data/raw/&lt;jeu&gt;<br/>fichiers bruts + manifest.json"]
    R -->|task data:ml:prepare| P["data/processed/&lt;jeu&gt;<br/>tables Parquet + quality-report.json"]
    P -.->|Phase 7 : ai-jobs ; Phases 8 et 9| J["workers des jobs<br/>ai-service (ai-jobs), risk-lab"]
```

- `libs/datasets` (paquet du dépôt), lancé sur le poste avec uv : aucun service de la plateforme ne télécharge ces jeux.
- Aucun fichier de données dans git : chaque poste les reconstruit en une commande, avec la même empreinte quand la source n'a pas changé.

---

## 7. C4 niveau 3 (aperçu) — Modules de `core-api`

Dépendances autorisées entre modules Spring Modulith. Flèche pleine = appel de l'API publique du module ; pointillé = écoute d'événements.

```mermaid
flowchart LR
    classDef module fill:#1168bd,stroke:#0b4884,color:#ffffff
    classDef shared fill:#8a8a8a,stroke:#5e5e5e,color:#ffffff

    identity["identity"]:::module
    market["market<br/>cache des cotations, WebSocket"]:::module
    trading["trading"]:::module
    portfolio["portfolio"]:::module
    risk["risk"]:::module
    learning["learning"]:::module
    challenges["challenges"]:::module
    reporting["reporting<br/>rapport hebdomadaire (ADR-040 D5)"]:::module
    admin["admin"]:::module
    audit["audit"]:::module
    demo["demo<br/>rejeu des clients de démonstration<br/>(profil demo-replay seulement)"]:::module
    jobs["jobs<br/>relais de la progression des calculs"]:::module
    notifications["notifications<br/>cloche, préférences, alertes de prix,<br/>annonces (ADR-052)"]:::module
    shared["shared<br/>Money, Currency, erreurs"]:::shared

    trading --> portfolio
    trading --> risk
    trading --> market
    risk --> portfolio
    risk --> market
    reporting --> portfolio
    reporting --> trading
    reporting --> risk
    reporting --> identity
    challenges --> portfolio
    challenges --> trading
    challenges --> learning
    challenges --> market
    learning --> portfolio
    learning --> trading
    learning --> market
    learning --> identity
    admin --> identity
    admin --> learning
    admin --> challenges
    demo --> identity
    demo --> market
    demo --> trading
    demo --> risk
    notifications --> identity
    notifications --> market

    trading -. "OrderExecuted" .-> audit
    trading -. "OrderExecuted" .-> challenges
    trading -. "OrderExecuted" .-> risk
    identity -. "UserRegistered, RoleChanged, LoginSucceeded" .-> audit
    admin -. "SettingChanged" .-> audit
    trading -. "OrderNotice" .-> notifications
    jobs -. "JobFinished" .-> notifications
    challenges -. "CompetitionFinished" .-> notifications
    identity -. "SecurityNotice, AccountErased" .-> notifications
    audit -. "ExternalActionRecorded (GAME_LEVEL_PASSED)" .-> notifications
    market -. "PriceChanged" .-> notifications
```

Les écouteurs du module `notifications` sont des `@ApplicationModuleListener` (ADR-052 D1) : ils s'exécutent après la validation du fait, dans leur propre transaction, sur le petit groupe de fils `evenements-` (`AsyncEventsConfiguration`) ; une notification qui échoue n'annule jamais un ordre. La notification écrite est poussée sur `/user/queue/notifications`, puis envoyée par e-mail si son destinataire l'a choisi.

Chaque module suit les couches `api → application → domain` et `infrastructure → domain` (CLAUDE.md §6). Le module `shared` ne dépend de personne.

### Rejeu des clients de démonstration (étape E, ADR-017)

`task seed:demo` arrête le core-api de la plateforme et lance la même image avec le profil `demo-replay`. Dans ce processus, et seulement là :
- l'horloge est celle du rejeu ;
- l'abonnement Redis aux cotations et la publication des instruments suivis sont coupés ;
- les cours historiques réels (`GET /internal/v1/history/real-daily` de market-engine) entrent par l'événement `QuoteReceived`, comme ceux de market-engine.

Chaque client de démonstration appelle l'API HTTP de ce processus avec son jeton. Ses ordres sont jugés à leur instant passé :
- par market-engine, qui reçoit `at` dans `/internal/v1/executions/simulate` ;
- avec les seules clôtures d'avant ce jour pour le risque (`asOf` dans `/internal/v1/risk/report` et `/compare`).

Sur la plateforme, `at` et `asOf` sont absents (port `ReplayedInstant` vide).

### Histoire de démonstration (`task seed`, Phase 12)

`infra/scripts/seed_story.py` tourne dans le conteneur `market-engine`, sans dépendance, et appelle le **gateway** avec le jeton de chaque compte. Il n'écrit jamais en base : un refus du risque pré-trade s'applique à lui comme à n'importe quel client. Chaque histoire vérifie d'abord si elle existe déjà, la commande se relance donc sans rien recréer. Son résultat est vérifié à l'écran par `e2e/demo-story.spec.ts`.

### Stratégies en direct (EXT-16, ADR-040)

`LiveStrategyTicker` réveille `LiveStrategyService` : pour chaque stratégie active, `core-api` demande sa décision à `market-engine` (port `LiveStrategyEngine`, route `/internal/v1/live-strategies`), qui rejoue la règle sur les clôtures. Un ordre passe ensuite par `OrderService.placeForStrategy`, soit le même chemin qu'un ordre manuel. Le risque, les frais et l'audit s'appliquent donc à l'identique. Chaque décision, même « ne rien faire », est gardée avec sa raison dans `live_strategy_decisions`.

### Arène : concours (tranche 6f, ADR-026)

```mermaid
flowchart LR
    web["Interface\nArène · Un concours"] --> gw[gateway]
    gw --> ch["core-api, module challenges"]
    ch -->|"CompetitionPortfolios : ouvrir, valoriser"| pf["module portfolio"]
    tr["module trading"] -->|"TradingAccount.isTradingOpenAt"| pf
    snap["CompetitionSnapshotJob\nchaque heure"] --> ch
    fin["CompetitionFinalizer\nchaque minute"] --> ch
    ch --> db[("core : competitions,\ncompetition_entries,\ncompetition_snapshots")]
```

- **Portefeuille dédié** : le module `challenges` n'appelle que l'API publique `CompetitionPortfolios` du module `portfolio` (ouvrir à l'inscription, valoriser pour le classement). Le portefeuille de concours porte sa fenêtre de trading : le trading la vérifie à la saisie d'un ordre, et le grand livre refuse dans la transaction de l'exécution un ordre en attente déclenché hors de la fenêtre (ADR-026 D1).
- **Classement** (F-ARN-01) : valeurs relevées à l'inscription, chaque heure (`CompetitionSnapshotJob`) et à la fin ; le classement en direct y ajoute la valeur du moment. Une fois la fin passée, `CompetitionFinalizer` relève la dernière valeur et fige rang, rendement, drawdown et score dans les inscriptions.
- **Journal d'audit** : concours écrit, modifié, archivé, inscription (`COMPETITION_*`), comptés dans le module « Arène » des statistiques.
- **Défis et badges** (ADR-026 D5-D6) : à chaque lecture de « Mes défis », `AccountHistoryReader` rassemble l'historique daté du compte par les API publiques (`OwnerPositions`, `OwnerTrading` avec l'historique des protections, `InstrumentCatalogue`, `learning.LearnerMilestones`, inscriptions) ; `ChallengeEvaluator`, pur, en tire la progression et la date de chaque réussite, gardée dans `challenge_completions`.

### Console d'administration : statistiques et supervision (étape E3, ADR-019)

```mermaid
flowchart LR
    web["Interface\nStatistiques · Supervision"] -->|toutes les 10 à 15 s| gw[gateway]
    gw --> admin["core-api, module admin"]
    admin -->|API publiques| mods["identité · portefeuilles\ntrading · risque · marché"]
    admin -->|jours clos + suite à la demande| sql[("vues matérialisées\net fonctions par jour (core)")]
    admin -->|PromQL, réseau interne| prom[Prometheus]
    admin -->|market:status · news:status| redis[(Redis)]
    admin -->|pg_stat_statements| pg[(PostgreSQL)]
```

- **Clients et performances (ADM-09)** : comptes, portefeuilles au cours du moment, ordres des 30 derniers jours et alertes ouvertes, lus par les API publiques des modules. Rendement F-ADM-01, en dollars au taux du moment.
- **Statistiques (ADM-11)** :
  - une fonction SQL par mesure ;
  - les jours clos dans des vues matérialisées, rafraîchies sans bloquer les lectures, au démarrage et chaque nuit ;
  - la suite calculée à la demande, à partir de la limite gardée dans `statistics_refreshes` ;
  - l'Arène (ADR-026 D8, `GET /api/v1/admin/statistics/arena`) : concours, inscriptions et défis réussis lus à la demande sur un même instantané (`JdbcArenaReadings`), les titres des défis par l'API publique `challenges.ChallengeCatalogue`.
- **Supervision (ADM-12)** :
  - mesures de Prometheus ;
  - état publié par les processus de market-engine ;
  - taille de la base, partitions par défaut et requêtes les plus coûteuses.

---

## 8. Sécurité de bout en bout (Phase 2, détail : ADR-005)

| Couche | Mesure | Exigence |
|---|---|---|
| Navigateur | HTTPS (port 5443) ; jeton d'accès en mémoire seulement ; cookie de rafraîchissement `HttpOnly; Secure; SameSite=Strict; Path=/api/v1/auth` ; un seul renouvellement à la fois, même entre onglets | SEC-01, SEC-03 |
| Gateway | vérification du JWT ES256 (JWKS de core-api), routes publiques explicites, rate limiting Redis (30 connexions par minute et par IP), CORS strict, en-têtes de sécurité, `/internal/**` jamais routé | SEC-06 |
| Services | chaque service revérifie le JWT ; permissions fines (`@PreAuthorize`, `require_permission`) ; validation des entrées ; erreurs Problem Details | SEC-02, SEC-06 |
| Base | un rôle PostgreSQL par service ; e-mail et secret 2FA chiffrés en AES-256-GCM (convertisseur JPA) ; mots de passe Argon2id ; jetons stockés hachés | SEC-03, SEC-05 |
| Audit | journal en ajout seul (trigger), chaîné par HMAC-SHA256 (clé hors base), écrit dans la transaction de l'action, vérifiable par l'administrateur | SEC-07, EXT-07 |

### Connexion, rafraîchissement, appel protégé

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant W as Interface (navigateur)
    participant N as Nginx (HTTPS)
    participant G as gateway
    participant C as core-api
    participant R as risk-lab
    U->>W: e-mail + mot de passe
    W->>N: POST /api/v1/auth/login
    N->>G: + X-Forwarded-For
    G->>G: quota de connexions par IP (Redis)
    G->>C: route publique
    C->>C: Argon2id, verrouillage, 2FA ?, journal d'audit
    C-->>W: jeton d'accès ES256 (15 min) + cookie HttpOnly (7 j)
    W->>N: GET /api/v1/risk-lab/access (Authorization: Bearer)
    N->>G: requête
    G->>G: vérifie la signature via le JWKS de core-api (en cache)
    G->>R: requête + Authorization
    R->>R: revérifie le jeton, contrôle la permission
    R-->>W: 200
    Note over W: 15 minutes plus tard, le jeton expire
    W->>G: requête protégée → 401
    W->>G: POST /api/v1/auth/refresh (cookie, verrou Web Locks)
    G->>C: route publique
    C->>C: rotation : ancien jeton révoqué, nouveau de la même famille
    C-->>W: nouveau jeton d'accès + nouveau cookie
    W->>G: même requête, rejouée une fois
```
