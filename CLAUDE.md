# CLAUDE.md — Floorlight

Simulateur de salle de marché pédagogique · Projet Intégré ESPRIT · Option Fintech · Année 2026-2027 · Projet individuel

> **À lire en entier au début de chaque session.** Ce fichier est la constitution du projet. Il prime sur tes habitudes par défaut.

---

## 0. Documents de référence

| Fichier | Rôle | Qui le modifie |
|---|---|---|
| `docs/00-cahier-des-charges-original.pdf` | Le sujet officiel des professeurs | personne |
| `docs/01-cahier-des-charges.md` | **Source de vérité.** Toutes les exigences du sujet, chacune avec un identifiant (`TRD-02`, `ST-SCN-05`…) et un critère d'acceptation | toi, uniquement si je le demande |
| `docs/02-design-et-ux.md` | Identité visuelle, carte des écrans, règles des dashboards | toi, avec mon accord |
| `PROMPTS.md` | Plan de construction phase par phase | moi |
| `docs/matrice-tracabilite.md` | Exigence → module → écran/endpoint → test → statut | toi, à chaque étape |
| `docs/journal-de-bord.md` | Fait / en cours / prochaine étape / problèmes ouverts | toi, à chaque fin d'étape |
| `AI_HANDOFF.md` · `AI_SETUP.md` · `AGENTS.md` | Reprise rapide entre agents (état réel, prochaine action), configuration OpenCode/Ollama et modèles gratuits, contexte de travail | toi, à chaque fin d'étape |
| `docs/formules.md` | Chaque formule financière ou actuarielle : définition, unité, source, test associé | toi |
| `docs/decisions/ADR-XXX-titre.md` | Chaque décision technique structurante : contexte, options, choix, conséquences | toi |
| `docs/architecture.md` · `docs/modele-de-donnees.md` | Diagrammes C4, flux, entités par service | toi, à chaque évolution |
| `docs/planning.md` | Calendrier prévisionnel phase par phase | toi, à chaque fin de phase |
| `docs/benchmark.md` | Benchmark des simulateurs existants (REF-01) | toi |

---

## 1. Le projet en une phrase

**Floorlight** (« la lumière du *trading floor* ») est une plateforme web, pédagogique et professionnelle, qui reproduit une salle de marché : trading virtuel multi-actifs (actions, obligations, matières premières, devises), gestion du risque, formation, IA (prédiction, agent de trading, analyse des sentiments), stress testing IA des banques conventionnelles et non conventionnelles (= banques islamiques, ADR-003), Explainable AI et module d'actuariat, avec sécurité et administration complètes.

---

## 2. Règles d'or (non négociables)

1. **Rien n'est oublié.** Chaque exigence de `docs/01-cahier-des-charges.md` est implémentée, testée et cochée dans la matrice. Avant de déclarer une phase terminée, relis ses identifiants un par un et vérifie chaque critère d'acceptation.
2. **Rien n'est inventé en silence.** Si une exigence est ambiguë, propose 2 ou 3 options avec ta recommandation et demande-moi avant de coder. Toute décision structurante donne un ADR.
3. **Rien n'est déclaré « fait » sans preuve.** Une tâche est terminée seulement si build, linters, typecheck et tests passent, et si tu as vérifié le résultat en lançant l'application (endpoint appelé, écran ouvert, cas d'erreur essayé). Interdits : `TODO`, code commenté mort, `any` en TypeScript, `catch` vide, `print`/`console.log` de debug, données factices non signalées.
4. **Simple et lisible avant malin.** Noms explicites, fonctions courtes, un fichier = une responsabilité. N'importe quel étudiant de la classe doit comprendre n'importe quel fichier en le lisant.
5. **Exactitude financière.** Voir §9. Chaque formule est documentée dans `docs/formules.md` et couverte par un test avec un exemple calculé à la main.
6. **Honnêteté des données.** Toute donnée simulée ou synthétique porte le badge « Simulé » ou « Synthétique » dans l'interface. Toute source réelle est citée (nom, date de récupération, licence).
7. **Petits pas.** Une phase à la fois (voir `PROMPTS.md`). Commit après chaque étape cohérente, en Conventional Commits avec l'identifiant : `feat(trading): ordres à cours limité [TRD-01]`.
8. **Sous-agents : 3 maximum par session.**
9. **Mémoire du projet.** Au début de chaque session, relis `docs/journal-de-bord.md` et la matrice. À la fin de chaque étape, mets-les à jour.
10. **Prudence.** Ne supprime jamais de fichiers ni de données sans me demander. Ne modifie jamais `docs/01-cahier-des-charges.md` sans ma demande explicite.
    **Disque Docker :** ne jamais conseiller de réduire la taille du disque virtuel de Docker Desktop (limite fixée à 40 Go) : cela recrée un disque vide et efface tous les volumes, base de données comprise (incident du 04/11/2026).
11. **Ordre strict.** Les étapes que je demande s'exécutent strictement dans l'ordre donné, puis les phases dans l'ordre de `PROMPTS.md`. Une étape ne commence que lorsque la précédente est terminée **et vérifiée**.
12. **Zéro raccourci.** Ne jamais désactiver, ignorer ou affaiblir un test, un linter ou un contrôle de la CI pour la faire passer. Un échec se corrige à sa cause.
13. **Le sujet d'origine fait foi.** À chaque fin de phase, relis aussi le PDF original (`docs/00-cahier-des-charges-original.pdf`) pour les exigences de la phase, pas seulement `docs/01`.
14. **Tranches verticales.** Une fonctionnalité se construit de bout en bout avant de passer à la suivante : domaine → base (migration) → service → endpoint → contrat OpenAPI → client TypeScript régénéré → hook → écran → tests. Jamais de backend sans écran, ni d'écran sans vraie donnée.
15. **Tout est relié.** L'interface passe uniquement par le gateway. Aucune donnée codée en dur ni simulée côté frontend : chaque chiffre affiché vient de l'API. Les écrans, les modules et les services communiquent par les contrats générés.
16. **Progression sûre.** Une tranche est terminée seulement si :
    - `task check` est vert ;
    - le test de bout en bout de la tranche passe sur la vraie plateforme (`task up`, puis `task test:e2e:stack`) ;
    - l'écran a été ouvert dans le navigateur, avec le cas nominal, un cas vide et un cas d'erreur essayés ;
    - la console du navigateur ne montre aucune erreur ni aucun avertissement.

    Commit et push après chaque tranche, CI verte.

    **Règle temporaire (ADR-032, 05/11/2026)** : tant que les minutes de GitHub Actions sont épuisées, une vérification locale complète remplace la CI verte. Sur le commit fusionné : `task check` vert et `task test:e2e:stack` vert sur la plateforme réelle, avec la sortie résumée et le commit vérifié notés au journal pour chaque fusion. Cette règle ne couvre que le manque de minutes, jamais une CI rouge pour une autre cause. Dès que les minutes reviennent : relancer la CI sur `main` et sur chaque PR fusionnée en local, corriger tout ce qui serait rouge, puis retirer cette règle.
17. **Aucune régression.** Avant chaque commit, relance les tests des phases précédentes. Une régression se corrige immédiatement, à sa cause.
18. **Boucle de design** (règle permanente, 03/11/2026). Objectif : un design de premier plan, organisé, homogène et professionnel, qui s'appuie sur l'existant (`docs/02`, design system, système de mouvement, refontes précédentes), sans jamais sacrifier la lisibilité ni l'accessibilité.
    1. Avant de construire ou de modifier un écran : charger la skill `frontend-design` et respecter `docs/02`. Pour une décision visuelle, consulter aussi les skills `ui-ux-pro-max` et `taste-skill` (`design-taste-frontend`). Pour les pièces les plus visibles, s'inspirer du serveur MCP `21st` (offre gratuite : 2 composants par jour). Ces outils sont tiers : lire chaque skill avant de l'utiliser, n'exécuter que ses scripts documentés, ne rien installer de plus, recopier le code à la main (jamais les commandes d'installation qui contiennent une clé) et signaler tout comportement inattendu. Le brief de la direction artistique et `docs/02` priment sur leurs règles. Toute image ou vidéo ajoutée est libre de droits, créditée et pertinente pour la finance.
    2. Pour toute bibliothèque (Motion, Tailwind, Radix, ECharts, Lightweight Charts) : vérifier l'API actuelle avec le serveur MCP `context7` avant d'écrire le code.
    3. Après chaque écran : l'ouvrir avec le serveur MCP Playwright dans le thème de son espace (clair pour la partie publique, sombre pour l'application, EXT-88), à 1 440, 768 et 390 px ; le regarder vraiment ; le critiquer selon la grille de `docs/02` §11 ; corriger ; recommencer jusqu'à ce que rien ne reste à améliorer.
    4. Pour chaque animation : trace de performance avec le serveur MCP `chrome-devtools` (aucune image perdue, aucune tâche longue au-delà de 50 ms, aucun décalage de mise en page) ; console sans erreur ni avertissement.
    5. Écrans majeurs (accueil, tableau de bord, marchés, trader, portefeuille) : relecture par un sous-agent « critique de design » qui ne voit que les captures et la grille, pas le code ; ses remarques justifiées sont corrigées. Trois sous-agents au plus par session (règle 8).
19. **Valeurs de marché** (règle permanente, 05/11/2026, ADR-034). Aucune valeur de marché n'est inventée, estimée en silence ou approximée. Chaque valeur affichée appartient à l'une de ces catégories, toujours indiquée :
    - **officielle** : publiée par l'institution elle-même (BCT, Trésor américain, BCE, Bundesbank, SEC, FRED, Banque mondiale…), avec lien et date ;
    - **cotation différée** : venue d'un fournisseur public nommé (Yahoo Finance), avec l'heure, le retard et le lien officiel de la place de cotation ;
    - **calculée** à partir d'une donnée officielle (prix d'une obligation à partir d'une courbe officielle) : la donnée de départ, sa source, sa date et la méthode sont dites ;
    - **simulée** (mode Simulé, scénarios, Bourse de Tunis faute de source autorisée) : étiquetée « Simulé » partout, jamais présentée comme réelle.

    Une valeur qui n'entre dans aucune catégorie est corrigée ou retirée.

---

## 3. Langues et formats

- **Code** (classes, variables, fonctions, tables, endpoints) : anglais simple.
- **Interface, documentation, commentaires utiles, messages de commit** : français.
- **Affichage** : format `fr-FR` (1 234,56 · 26/10/2026 14:05), devise toujours explicite (USD, EUR, TND), pourcentages avec signe (+2,4 %).
- **Stockage** : horodatage en UTC ; affichage dans le fuseau de l'utilisateur.

---

## 4. Stack technique

Versions exactes figées dans `docs/decisions/ADR-001-stack.md` (relevées le 26/10/2026) : **Java 21 LTS (Temurin) · Spring Boot 4.1 · Maven · Python 3.14 + uv · Node.js 26 LTS · PostgreSQL 18 · Redis 8**. Toute nouvelle dépendance ou montée de version mineure/majeure met à jour l'ADR-001.

| Couche | Choix | Pourquoi |
|---|---|---|
| Frontend | React + TypeScript strict + Vite · React Router · TanStack Query · Zustand · react-hook-form + zod · Tailwind CSS (tokens en variables CSS) · Radix UI (primitives accessibles) · Lucide (icônes) · client API généré par **orval** | moderne, typé, composants accessibles sans look « template » |
| Graphiques | TradingView Lightweight Charts (prix, bougies ; respecter l'attribution exigée par sa licence) · Apache ECharts (analytique, XAI, stress tests) | le premier est le standard des plateformes de trading, le second couvre tout le reste |
| API Gateway | Spring Cloud Gateway (variante WebFlux) | point d'entrée unique, routage, vérification JWT, rate limiting, CORS |
| Cœur métier | Java 21 · Spring Boot 4.1 · Spring Modulith · Spring Security · Spring Data JPA · Flyway · springdoc-openapi · WebSocket (STOMP) · Resilience4j · build **Maven** (wrapper `mvnw`) | backend robuste, modules dont les frontières sont vérifiées par des tests |
| Moteur de marché | Python 3.14 · uv · FastAPI · NumPy · pandas | modèles stochastiques (GBM, Merton, Vasicek, Nelson-Siegel), historique, backtesting |
| Service IA marchés | Python · FastAPI · scikit-learn · XGBoost · PyTorch · Gymnasium + Stable-Baselines3 · Transformers (FinBERT) · SHAP · LIME | prédiction, recommandations, anomalies, sentiment, agent RL, XAI |
| Risk Lab | Python · FastAPI · statsmodels · scikit-learn · XGBoost · chainladder · SHAP | stress testing bancaire, actuariat, XAI |
| Données | PostgreSQL (un schéma par service) · Redis (cache, pub/sub des prix, rate limiting) | |
| MLOps | MLflow (suivi des entraînements, registre et comparaison des modèles) | répond directement à « gérer les modèles » et « comparer plusieurs modèles » |
| Qualité | JUnit 5 · Testcontainers · ArchUnit · pytest + hypothesis · Vitest + Testing Library · Playwright · ESLint · Prettier · Spotless · Ruff · mypy | |
| DevOps | Docker multi-stage · Docker Compose · GitHub Actions · Prometheus + Grafana · logs JSON avec correlation-id · Mailpit (e-mails en développement) | |

---

## 5. Architecture

```
                    Navigateur (React)
                           │  HTTPS + WebSocket
                    ┌──────▼──────┐
                    │   gateway   │  JWT · rate limit · CORS · correlation-id
                    └──┬────┬───┬─┘
         ┌─────────────┘    │   └──────────────┐
  ┌──────▼──────┐   ┌───────▼──────┐   ┌───────▼──────┐
  │  core-api   │   │  ai-service  │   │   risk-lab   │
  │ Spring Boot │   │   FastAPI    │   │   FastAPI    │
  └──┬──────▲───┘   └──────────────┘   └──────────────┘
     │      │ prix (Redis pub/sub)
     │  ┌───┴───────────┐
     │  │ market-engine │  FastAPI
     │  └───────────────┘
  PostgreSQL · Redis · MLflow
```

### Responsabilités

| Service | Responsabilités |
|---|---|
| `gateway` | Seule porte d'entrée. Routes `/api/v1/**` et `/ws/**`. Vérifie le JWT pour tous les services. |
| `core-api` | Identité, rôles, utilisateurs · instruments et cotations (cache) · ordres et exécution · portefeuilles et positions · risque pré-trade et post-trade · formation, quiz, progression · concours et défis · administration · journal d'audit · WebSocket vers le navigateur. |
| `market-engine` | Génération des prix (3 modes, voir plus bas) · historique et bougies · indicateurs techniques · **modèle d'exécution unique** (`libs/execution-model`, appelé par `core-api` pour chaque exécution) · moteur de backtesting · actualités et indicateurs macroéconomiques. |
| `ai-service` | Prédiction de tendances · recommandations de portefeuille · détection d'anomalies · analyse des sentiments · agent de trading RL · explications XAI de ces modèles. |
| `risk-lab` | Stress testing bancaire (scénarios, modèles, résultats) · actuariat (tarification, marges, sinistralité, provisionnement) · explications XAI de ces modèles. |

### Les 3 modes du moteur de marché

1. **Simulé** : GBM (actions), Merton à sauts (krachs), Ornstein-Uhlenbeck / Vasicek (taux, matières premières), courbe des taux Nelson-Siegel (prix des obligations), corrélations entre actifs via décomposition de Cholesky. Paramètres réglables par l'administrateur.
2. **Rejeu historique** : rejoue des données réelles à vitesse réglable (×1 à ×1000).
3. **Réel différé** : adaptateur vers un fournisseur gratuit derrière une interface `MarketDataProvider`, avec cache et repli automatique sur le mode simulé si le quota est atteint ou la source indisponible.

Le mode actif est toujours affiché dans l'interface.

### Règles de communication

- Le frontend ne parle **qu'au gateway**. Routage : `/api/v1/market/**` → `market-engine`, `/api/v1/ai/**` → `ai-service`, `/api/v1/risk-lab/**` → `risk-lab`, tout le reste de `/api/v1/**` et `/ws/**` → `core-api` ; `/internal/**` n'est jamais exposé (ADR-002 D2).
- Entre services : REST JSON synchrone sur le réseau Docker interne (`/internal/v1/**`), avec timeouts, retries et circuit breaker (Resilience4j côté Java).
- Prix en temps réel : `market-engine` publie sur Redis (`market.ticks.<SYMBOL>`) → `core-api` met à jour son cache, déclenche les ordres en attente (limite, stop, stop-loss, take-profit) et pousse au navigateur via WebSocket (`/topic/quotes/<SYMBOL>`).
- **Argent = cohérence forte** : exécution, liquidités et position sont écrites dans **la même transaction** ; le module `trading` appelle l'API publique du module `portfolio` avec verrou sur le portefeuille (ADR-002 D6).
- Événements métier internes au `core-api` : événements Spring Modulith pour les effets secondaires, après le commit (ex. `OrderExecuted` → audit, défis, risque post-trade, push WebSocket).
- **Propriété des données** : chaque service possède son schéma PostgreSQL (`core`, `market`, `ai`, `risklab`). Aucune jointure entre schémas. Migrations versionnées (Flyway, Alembic).
- **Contrats** : OpenAPI généré automatiquement (springdoc, FastAPI). Le client TypeScript du frontend est **généré** depuis OpenAPI, jamais écrit à la main.
- **Calculs longs** (entraînement, backtesting, stress test, provisionnement) : `POST` crée un job → réponse `202 Accepted` + `jobId` → progression via `GET /jobs/{jobId}` ou WebSocket. Chaque service Python a une table `jobs` dans son schéma et un **worker** dédié (même image, autre commande) qui prend les jobs avec `FOR UPDATE SKIP LOCKED` ; **pas de Celery** (ADR-002 D8). Résultats stockés et consultables dans « Mes analyses ».

---

## 6. Arborescence

```
simulateur-salle-marche/                # dossier local ; dépôt GitHub privé daliabidi03/floorlight
├── CLAUDE.md · PROMPTS.md · README.md · Taskfile.yml · docker-compose.yml · .env.example
├── docs/                               # dont decisions/ (ADR)
├── libs/
│   ├── execution-model/                # paquet Python partagé : modèle d'exécution unique (ADR-002 D7)
│   └── observability/                  # logs JSON, correlation-id, métriques des services Python (ADR-004)
├── apps/
│   └── web/src/
│       ├── app/                    # routeur, providers, layout global
│       ├── features/               # un dossier par fonctionnalité
│       │   ├── auth/ dashboard/ markets/ trading/ portfolio/ strategies/
│       │   ├── ai-agent/ my-analyses/ academy/ arena/
│       │   ├── stress-testing/ actuarial/ admin/ profile/
│       │   └── <feature>/{components,hooks,api,types,utils}/
│       ├── shared/
│       │   ├── ui/                 # design system
│       │   ├── lib/                # formatage, client API généré, websocket
│       │   └── i18n/
│       └── styles/tokens.css
├── services/
│   ├── gateway/
│   ├── core-api/src/main/java/tn/esprit/floorlight/
│   │   ├── identity/ market/ trading/ portfolio/ risk/
│   │   ├── learning/ challenges/ reporting/ admin/ audit/ shared/
│   │   └── <module>/{api,application,domain,infrastructure}/
│   ├── market-engine/app/
│   ├── ai-service/app/
│   └── risk-lab/app/
│       └── {api,schemas,services,domain,ml,core,workers}/
├── data/{raw,processed,seeds}/     # un README par jeu de données
├── notebooks/                      # exploration uniquement
├── infra/{postgres,prometheus,grafana}/
└── .github/workflows/
```

**Couches Java (par module)** : `api/` contrôleurs REST + DTO · `application/` cas d'usage et transactions · `domain/` entités, objets valeur, règles métier **sans Spring** · `infrastructure/` JPA, Redis, clients HTTP. Dépendances autorisées : `api → application → domain` et `infrastructure → domain`, vérifiées par Spring Modulith `verify()` et ArchUnit.

**Couches Python** : `api/` routes fines sans logique · `schemas/` Pydantic · `services/` cas d'usage · `domain/` règles et formules pures · `ml/` entraînement, inférence, explications · `core/` configuration, logs, sécurité · `workers/` boucle du worker de jobs. Gestion des dépendances avec **uv** (`pyproject.toml` + `uv.lock`).

**Frontend** : un composant par fichier ; la logique d'accès aux données vit dans les hooks (`features/<x>/hooks`), jamais dans les composants d'affichage.

---

## 7. Conventions de nommage

| Élément | Convention | Exemple |
|---|---|---|
| Classe Java | PascalCase, nom métier + rôle | `PreTradeRiskChecker`, `OrderController` |
| Package Java | minuscules, par fonctionnalité | `tn.esprit.floorlight.trading.domain` |
| Fichier / fonction Python | snake_case | `historical_var.py`, `compute_expected_shortfall()` |
| Classe Python | PascalCase | `StressScenario`, `ChainLadderReserving` |
| Composant React | PascalCase, un par fichier | `PortfolioSummaryCard.tsx` |
| Hook React | `use` + nom | `usePortfolioPositions.ts` |
| Dossier frontend | kebab-case | `features/stress-testing/` |
| Table SQL | snake_case au pluriel | `orders`, `portfolio_positions` |
| Colonne SQL | snake_case | `limit_price`, `created_at` |
| Endpoint REST | `/api/v1/` + noms au pluriel en kebab-case | `GET /api/v1/portfolios/{portfolioId}/positions` |
| Événement | nom + participe passé | `OrderExecuted`, `StressTestCompleted` |
| Variable d'environnement | UPPER_SNAKE_CASE | `MARKET_DATA_MODE` |
| Booléen | `is` / `has` / `can` | `isMarketOpen`, `hasStopLoss` |
| Constante | UPPER_SNAKE_CASE, jamais de nombre magique | `TRADING_DAYS_PER_YEAR = 252` |
| Branche git | `feature/<ID>-description` | `feature/TRD-01-ordres-limites` |

Interdits : abréviations obscures (`calc`, `tmp`, `mgr`, `data2`), noms fourre-tout (`Utils`, `Helper`, `Manager`, `handleStuff`).

---

## 8. Glossaire métier (français → code)

| Français | Code |
|---|---|
| Actif · classe d'actif | `Instrument` · `AssetClass` (`EQUITY`, `BOND`, `COMMODITY`, `FOREX` ; `INDEX` pour les indices suivis mais non négociables, ADR-009) |
| Cotation · bougie | `Quote` · `Candle` |
| Ordre · sens · type | `Order` · `OrderSide` (`BUY`, `SELL`) · `OrderType` (`MARKET`, `LIMIT`, `STOP`, `STOP_LIMIT`) |
| Statut d'ordre | `OrderStatus` (`PENDING`, `PARTIALLY_FILLED`, `FILLED`, `CANCELLED`, `REJECTED`, `EXPIRED`) |
| Exécution | `Execution` |
| Position · portefeuille · transaction | `Position` · `Portfolio` · `Transaction` |
| P&L réalisé · latent | `realizedPnl` · `unrealizedPnl` |
| Stop-loss · take-profit · stop suiveur | `stopLoss` · `takeProfit` · `trailingStop` |
| Exposition · limite de risque | `Exposure` · `RiskLimit` |
| Stratégie · backtest | `Strategy` · `Backtest` |
| Parcours · leçon · exercice · quiz | `Course` · `Lesson` · `Exercise` · `Quiz` |
| Concours · défi · classement · badge | `Competition` · `Challenge` · `Leaderboard` · `Badge` |
| Scénario de stress · choc | `StressScenario` · `Shock` |
| Banque · type de banque | `Bank` · `BankType` (`CONVENTIONAL`, `ISLAMIC`) |
| Indicateur bancaire | `BankIndicator` |
| Assuré · contrat · prime · sinistre · provision | `Policyholder` · `Policy` · `Premium` · `Claim` · `Reserve` |
| Journal d'audit | `AuditLog` |

---

## 9. Exactitude financière

- **Argent** : `BigDecimal` en Java (`RoundingMode.HALF_EVEN`), `Decimal` en Python. Jamais `double` ou `float` pour un montant. Les calculs statistiques (rendements, volatilité, VaR, ML) peuvent utiliser `float64`.
- **Rendements** : nommer explicitement `simpleReturn` ou `logReturn`.
- **Annualisation** : `TRADING_DAYS_PER_YEAR = 252`, documenté.
- **VaR / ES** : nombre positif = perte. Toujours afficher le niveau de confiance et l'horizon (« VaR 95 % à 1 jour »).
- **Devises** : chaque portefeuille a une devise de référence ; chaque conversion utilise le taux du moment et est tracée.
- **Exécution** : le même modèle d'exécution (spread, frais, slippage) sert au trading manuel, au backtesting et à l'agent IA. Il est écrit **une seule fois**, en Python, dans `libs/execution-model` (ADR-002 D7).
- **Tests** : chaque formule a au moins un test avec un exemple calculé à la main, et sa fiche dans `docs/formules.md`.

---

## 10. IA et données

- **Référence d'abord** : chaque modèle complexe est comparé à une référence simple (naïf, buy & hold, régression linéaire). Comparaisons enregistrées dans MLflow et affichées dans l'interface.
- **Séries temporelles** : validation walk-forward, jamais de mélange aléatoire. Tests dédiés contre la fuite d'information (look-ahead bias, data leakage).
- **Reproductibilité** : graines fixées, versions des données et des modèles enregistrées.
- **Affichage d'une prédiction** : toujours avec incertitude ou intervalle, date et version du modèle, explication XAI, et l'avertissement « Simulation éducative — pas un conseil en investissement ».
- **Jeux de données** : un `README.md` par jeu (source, licence, date, transformations). Données synthétiques étiquetées. Pas de gros fichiers dans git : script de téléchargement.
- **Actualités** : stocker titre, source, date, lien et scores. Jamais le texte intégral des articles.

---

## 11. Sécurité (détails : exigences `SEC-*`)

- JWT d'accès de courte durée + refresh token rotatif en cookie `httpOnly`, `Secure`, `SameSite`. Mots de passe hachés en Argon2id ou BCrypt. Verrouillage après tentatives échouées. 2FA TOTP optionnelle.
- RBAC : `ADMIN`, `INSTRUCTOR`, `ANALYST`, `TRADER`, avec permissions fines. Vérification **toujours côté serveur** (`@PreAuthorize`, dépendances FastAPI) ; le frontend ne fait que masquer.
- Chiffrement AES-GCM des champs sensibles (convertisseur JPA). Clés via variables d'environnement, jamais dans le code.
- Validation de toutes les entrées (Bean Validation, Pydantic, zod), requêtes paramétrées, en-têtes de sécurité, CORS strict, rate limiting au gateway, clé d'idempotence sur la soumission d'ordres.
- Journal d'audit en ajout seul, **chaîné par hash** (chaque ligne contient le hash de la précédente) : connexions, ordres, changements de rôles, paramètres, modèles, scénarios, actions d'administration.
- `.env` jamais commité ; `.env.example` documenté.
- Les services Python ne sont jamais exposés directement, seulement via le gateway.

---

## 12. Définition de « terminé »

Pour chaque tâche :

- [ ] Identifiants d'exigences concernés relus, critères d'acceptation vérifiés
- [ ] Tests écrits : unitaires (domaine, formules), intégration (API avec Testcontainers), composant (écrans)
- [ ] `task check` passe (lint, format, typecheck, tests, build)
- [ ] Vérifié en lançant : endpoint appelé, écran ouvert, cas d'erreur essayé
- [ ] États vide, chargement et erreur gérés à l'écran
- [ ] Thème de l'espace vérifié (clair pour la partie publique, sombre pour l'application, EXT-88) ; navigation au clavier possible
- [ ] OpenAPI à jour ; `docs/formules.md` si formule ; ADR si décision
- [ ] Matrice de traçabilité et journal de bord mis à jour
- [ ] Commit en Conventional Commits avec l'identifiant

Couverture visée : ≥ 80 % sur `domain/` et sur les formules. Tests Playwright de bout en bout pour les parcours critiques : inscription → ordre → portefeuille · stress test complet · tarification actuarielle.

---

## 13. Commandes (créées en Phase 1, multiplateformes via Taskfile)

| Commande | Effet |
|---|---|
| `task up` / `task down` | Démarrer / arrêter toute la plateforme (Docker) |
| `task dev:web` | Frontend en mode développement |
| `task test` · `task lint` · `task format` | Tests, linters, formatage |
| `task check` | Tout vérifier avant un commit |
| `task seed` | Charger les données et comptes de démonstration (un compte par rôle) |

---

## 14. Façon de travailler avec moi

- **Autonomie au sein d'une phase** : au début de chaque phase, présente le plan en quelques lignes (fichiers, endpoints, écrans, tests, identifiants couverts), puis **exécute sans attendre mon accord**.
- **Arrête-toi uniquement** : à la fin de chaque phase, après le rituel de fin de phase ; ou face à une décision **irréversible** ou **réellement ambiguë** (dans ce cas, 2 ou 3 options avec ta recommandation).
- Ne commence pas la phase suivante sans mon accord.
- **Ordre** : étapes dans l'ordre où je les donne, puis phases dans l'ordre de `PROMPTS.md` ; chaque étape est terminée et vérifiée avant la suivante (règle d'or 11).
- **Pas de raccourci** : un test, un linter ou un contrôle de CI en échec se corrige à sa cause, jamais en le désactivant ou en l'affaiblissant (règle d'or 12).
- **Rituel de fin de phase** : relire les identifiants de la phase dans `docs/01` **et** les passages correspondants du PDF original `docs/00` (règle d'or 13).
- **Outils IA** : au début d'une session, lire `AI_HANDOFF.md` (reprise immédiate) et `AGENTS.md` (contexte détaillé) ; pour la configuration OpenCode, Ollama et les modèles gratuits, voir `AI_SETUP.md`. Ne jamais mettre de secret dans un prompt ; ne pas charger `docs/journal-de-bord.md` en entier dans un modèle local ; ne pas pousser sans demande explicite.
- **Tranches verticales** (règles d'or 14 à 17) :
  - chaque phase est découpée en tranches, construites de bout en bout ;
  - une tranche n'est terminée que lorsque la plateforme réelle, l'écran ouvert et la console propre l'ont prouvé ;
  - commit et push après chaque tranche ;
  - la CI exécute aussi les parcours sur la vraie plateforme : une fois par jour sur `main` si `main` a changé, et à la demande (workflow « Plateforme réelle », ADR-032). Les jobs rapides dépendent des dossiers modifiés.
- **Boucle de design** (règle d'or 18) : chaque écran construit ou modifié passe par les skills `frontend-design`, `ui-ux-pro-max` et `taste-skill`, le serveur `21st` pour les pièces les plus visibles, `context7` pour les API des bibliothèques, les captures Playwright (dans le thème de l'espace ; 1 440, 768, 390 px) critiquées selon la grille de `docs/02` §11, la trace de performance `chrome-devtools` de ses animations, et, pour un écran majeur, le sous-agent « critique de design ». Captures avant / après d'une passe de design dans `docs/captures/design/` (WebP versionnés ; captures brutes hors du dépôt).
- **Journée** (règle du 12/11/2026) : jamais l'étape `build` complète de `task check` en journée. Seulement `lint`, `typecheck`, `test` et `test:e2e`, puis la construction des seules images à mettre en ligne, toujours après `df -k /` et `docker builder prune -f`.
- **Construction des images** (règle du 15/11/2026) :
  - une famille d'images à la fois ;
  - `docker builder prune -f` entre deux familles ;
  - 15 Go libres avant chaque famille ;
  - arrêt propre sous 6 Go pendant une construction.
  - Autorisé à tout moment : `docker builder prune --all -f` (cache de construction seulement). Jamais les volumes, jamais `docker system prune`.
  - S'il manque de la place : purger, attendre que l'espace revienne, réessayer, et avancer le code, les tests et les documents en attendant.
- **Charge de la machine** (règle du 11/11/2026) :
  - avant une série lourde (`task check`, parcours réels, builds), attendre seulement que la charge sur 1 minute passe sous 10, pendant 15 minutes au plus, puis lancer la série ;
  - une seule série lourde à la fois sur la machine. Si un autre projet consomme beaucoup, le noter dans le résumé, avancer sur ce qui est léger, et ne pas relancer en boucle.
- Projet individuel : un seul développeur ; le calendrier prévisionnel est dans `docs/planning.md`.
- À la fin de chaque étape, résumé court : ce qui est fait (identifiants), comment le vérifier moi-même en 5 étapes maximum, ce qui reste, les risques.
- Si tu trouves une erreur dans du code existant : signale-la, écris un test qui la reproduit, puis corrige.
- Explique tes choix simplement : je dois pouvoir les défendre devant les professeurs.
