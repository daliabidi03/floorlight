# ADR-001 — Versions de la stack technique

- **Statut :** accepté le 26/10/2026
- **Date :** 26/10/2026 (versions relevées ce jour)
- **Exigences concernées :** NFR-06, NFR-07, NFR-09 ; toute la stack de `CLAUDE.md` §4

---

## 1. Contexte

`CLAUDE.md` §4 fixe les briques (React, Spring Boot, FastAPI, PostgreSQL, Redis, MLflow…) et demande de vérifier au démarrage les **dernières versions stables ou LTS** pour les figer ici.

Méthode : API officielles (endoflife.date, Adoptium, api.spring.io, start.spring.io, Maven Central, PyPI, npm, Docker Hub, GHCR), puis contre-vérification des points critiques sur endoflife.date. Pour Python, une vraie résolution de dépendances (`uv pip compile`) a été lancée sur 3.12, 3.13, 3.14 et 3.15.

Règle de choix : la version stable la plus récente **dont le support couvre toute l'année universitaire** (jusqu'à fin juillet 2027) et **compatible avec le reste de la stack**. Une version de moins d'une semaine n'est retenue que si c'est un correctif d'une branche déjà éprouvée.

## 2. Écarts avec les documents initiaux du projet — validés

| Document | Écrit | Proposé | Raison |
|---|---|---|---|
| `CLAUDE.md` §4 | « Spring Boot 3 » | **Spring Boot 4.1** | La branche 3.5 (dernière 3.x) n'a **plus de support open source depuis le 30/06/2026** : plus aucun correctif de sécurité gratuit. Boot 4.1 est supporté jusqu'au 31/07/2027. |
| `PROMPTS.md` (prérequis) | « Python 3.12 » | **Python 3.14** | 3.12 ne reçoit plus que des correctifs de sécurité ; 3.14 est la version la plus récente supportée par **toutes** nos bibliothèques (torch, shap, chainladder…). 3.15 est exclue : pas de roue torch. |

Java 21 est **conservé** comme l'impose `CLAUDE.md` (Temurin 21 supporté au moins jusqu'à fin 2029). Java 25 LTS serait possible (Boot 4.1 le supporte) mais n'apporte rien d'indispensable ici.

Validé le 26/10/2026 : `CLAUDE.md` §4 et les prérequis de `PROMPTS.md` ont été mis à jour.

**Règle de repli Python :** si une dépendance s'avère incompatible avec Python 3.14, on retient la version de Python la plus récente compatible avec **toutes** les dépendances, et on le consigne ici (section 6).

## 3. Décision — versions figées

### Environnement et outils

| Outil | Version | Support | Remarque |
|---|---|---|---|
| JDK | **Eclipse Temurin 21** (LTS) — 21.0.13 publiée le 22/10/2026 ; Homebrew et Docker Hub diffusent encore 21.0.12, accepté | ≥ 31/12/2029 | Temurin plutôt qu'Oracle JDK (licence gratuite) |
| Node.js | **26.x** (LTS à partir du 28/10/2026) | fin de vie 30/04/2029 | Node 24 est déjà en maintenance ; Node 26 est la dernière version de l'ancien calendrier |
| Python | **3.14.10** | correctifs jusqu'au 01/10/2027 | |
| uv (gestion Python) | **0.13.5** | — | installe, verrouille (`uv.lock`) et lance ; reproductibilité NFR-09 |
| Maven | **3.9.16** (wrapper `mvnw`) | — | voir §4 (Maven ou Gradle) |
| Task | **3.54.0** | — | `Taskfile.yml` multiplateforme |
| Docker / Compose | 29.x / v5.x (installés) | — | |
| mkcert | **1.4.4** (ajouté le 28/10/2026) | — | certificat HTTPS de `localhost` reconnu par le système (`task cert`, ADR-005 §3) ; inutile en CI |
| Export du rapport (ajouté le 02/11/2026) | **@mermaid-js/mermaid-cli 11.12.0** · **marked 15.0.12** · **@marp-team/marp-cli 4.5.1** | — | `task rapport` (`docs/rapport/exporter.mjs`) : diagrammes Mermaid en SVG, rapport en PDF, présentation en PDF et PPTX ; lancés à la demande par `npx`, versions figées dans le script, **pas des dépendances du projet** ; le navigateur est le Chromium déjà installé par Playwright ; tous sous licence MIT |
| Mesure Lighthouse (ajoutée le 02/11/2026) | **lighthouse 13.5.0** (Apache-2.0 ; version du 18/09/2026, la 13.6.0 du 27/10/2026 a moins de deux semaines) | — | `task lighthouse` (`docs/captures/design/lighthouse.mjs`) : page d'accueil sur téléphone, médiane de trois passages ; lancé à la demande par `npx`, pas une dépendance du projet. GIF des captures : Pillow, déjà installée avec market-engine (`docs/captures/design/gif_from_frames.py`) |

### Backend Java (`core-api`, `gateway`)

| Composant | Version |
|---|---|
| Spring Boot | **4.1.2** (Spring Framework 7.0) |
| Spring Cloud | **2025.1.4 « Oakwood »** — Gateway 5.0.4, starter `spring-cloud-starter-gateway-server-webflux` |
| Spring Modulith | **2.1.2** |
| springdoc-openapi | **3.2.0** |
| Resilience4j | **2.4.0** (`resilience4j-spring-boot4`) — version alignée explicitement (le BOM Spring Cloud tire encore 2.3.0) |
| Flyway · JUnit Jupiter · Testcontainers | versions **gérées par Boot 4.1.2** : 12.4.0 · 6.0.3 · 2.0.5 |
| ArchUnit | **1.5.1** |
| Spotless (`spotless-maven-plugin`) | **3.10.4** |

Pourquoi la variante **WebFlux** du gateway : c'est celle qui documente le routage WebSocket (`/ws/**`) et le rate limiting adossé à Redis (`RequestRateLimiter`).

Ajoutées en Phase 2 (ADR-005) :

| Composant | Version | Service | Rôle |
|---|---|---|---|
| `spring-boot-starter-security-oauth2-resource-server` | 4.1.2 (Spring Security **7.1.2**, Nimbus JOSE **10.9.1**) | core-api, gateway | JWT ES256 : émission (core-api), vérification (les deux) ; le nom `spring-boot-starter-oauth2-resource-server` est déprécié en Boot 4 |
| `org.bouncycastle:bcprov-jdk18on` | **1.86** | core-api | Argon2id (`Argon2PasswordEncoder`) |
| `spring-boot-starter-mail` | 4.1.2 (Angus Mail 2.0.5) | core-api | e-mails de vérification, de réinitialisation, d'invitation (Mailpit en développement) |
| `spring-boot-starter-security-test` | 4.1.2 | core-api (tests) | tests de sécurité |
| `spring-boot-starter-data-redis-reactive` | 4.1.2 (Lettuce 7.5.2) | gateway | rate limiting adossé à Redis |
| `org.testcontainers:testcontainers` | 2.0.5 (géré par Boot) | gateway (tests) | Redis réel dans les tests du rate limiting |

Ajoutées en Phase 4 (ADR-012) :

| Composant | Version | Service | Rôle |
|---|---|---|---|
| `io.github.resilience4j:resilience4j-circuitbreaker` · `resilience4j-retry` | **2.4.0** (celle retenue plus haut) | core-api | appels au modèle d'exécution de market-engine : disjoncteur et nouvelle tentative, sans annotation (décorateurs explicites, lisibles) |
| `floorlight-execution-model` (paquet du dépôt, `libs/execution-model`) | 0.1.0, aucune dépendance | market-engine (puis backtesting, agent IA) | modèle d'exécution unique (ADR-002 D7) |
| orval, option `headers: true` | (version inchangée) | interface | les en-têtes déclarés par le contrat (ex. `Idempotency-Key`) deviennent des paramètres obligatoires du client généré |

### Services Python (`market-engine`, `ai-service`, `risk-lab`)

| Domaine | Paquets |
|---|---|
| API | FastAPI **0.162.0** · Pydantic **2.14.1** · uvicorn **0.54.0** |
| Base | SQLAlchemy **2.1.6** · Alembic **1.20.1** |
| Calcul | NumPy **2.5.4** · pandas **3.1.0** · SciPy **1.18.1** · statsmodels **0.15.0** |
| ML | scikit-learn **1.9.1** · `xgboost-cpu` **3.4.1** sous Linux (`xgboost` 3.4.1 sous macOS, déjà sans GPU) · torch **2.15.0+cpu** (index `download.pytorch.org/whl/cpu` sous Linux ; roue de PyPI sous macOS) |
| RL | Gymnasium **1.4.0** · Stable-Baselines3 **2.9.2** |
| NLP | transformers **5.21.0** (FinBERT) |
| XAI | shap **0.54.1** · lime **0.2.0.1** |
| Actuariat | chainladder **0.10.1** |
| MLOps | mlflow **3.17.2** (serveur, image Docker) · `mlflow-skinny` **3.17.2** (client d'ai-service) |
| Qualité | pytest **9.1.1** · hypothesis **6.170.12** · Ruff **0.17.2** · mypy **2.4.0** |

Les versions exactes de toutes les dépendances (y compris indirectes) sont figées dans `uv.lock` de chaque service.

Ajoutées en Phase 1 (ADR-004) : pydantic-settings (configuration), psycopg 3 (pilote PostgreSQL), prometheus-client (métriques), **httpx2 2.16.0** (client de test recommandé par Starlette 1.10, remplace httpx), uv_build (construction de `libs/observability`).

Ajoutées en Phase 2 (ADR-005) : **PyJWT 2.15.1** avec l'extra `crypto` (**cryptography 50.0.2**, cffi 2.1.1), dans le paquet partagé `libs/auth` (`floorlight-auth`) : vérification des jetons ES256 via le JWKS de core-api.

Ajoutées en Phase 3 (ADR-007), dans `market-engine` :

- **NumPy 2.5.4** : modèles de prix ;
- **redis 8.1.0** (redis-py) : publication des cotations ;
- **httpx2 2.16.0**, désormais aussi à l'exécution : téléchargements, flux RSS, fournisseur Réel différé.
- **defusedxml 0.7.1** (tranche 5c) : lecture des flux RSS d'Internet, protégée contre les bombes d'entités et les entités externes (ADR-007 D16) ; ses annotations de type **types-defusedxml 0.7.0.20260504** pour mypy.

Pour les tests : **testcontainers 4.15.0** (PostgreSQL et Redis réels) et **hypothesis 6.170.12** (tests de propriétés des modèles).

Dans `core-api` : `spring-boot-starter-data-redis` (Lettuce **7.5.2**) pour l'abonnement aux cotations, et `spring-boot-starter-websocket` (Spring WebSocket **7.0.10**) pour STOMP. Les deux sont gérés par Boot 4.1.2.

Dans `apps/web` : **`@stomp/stompjs` 7.5.0**, le client STOMP du navigateur.

Ajoutées le 31/10/2026 (étape 4, jeux de données de l'IA, ADR-020), dans le paquet du dépôt `libs/datasets` (`floorlight-datasets` 0.1.0, lancé sur le poste par `task data:ml`) : **pandas 3.1.0** (version déjà retenue plus haut), **pyarrow 26.0.0** (Apache-2.0 ; version du 09/10/2026 ; lecture et écriture des tables Parquet), **httpx2 2.16.0** (téléchargements) ; pour mypy, **pandas-stubs 3.0.5.260914** (BSD-3 ; la 3.1.0.261029 a deux jours). Outils de qualité alignés sur les autres paquets : mypy 2.4.0, pytest 9.1.1, Ruff 0.17.2.

Ajoutée le 31/10/2026 (Phase 5, ADR-021) : le paquet du dépôt **`floorlight-jobs`** (`libs/jobs`, 0.1.0) : file des calculs longs en base et worker (ADR-002 D8), avec les dépendances déjà retenues (SQLAlchemy 2.1.6, redis-py 8.1.0 ; Testcontainers 4.15.0 pour ses tests). Utilisé par market-engine (worker `market-jobs`), puis par ai-service et risk-lab.

Ajoutées le 31/10/2026 (Phase 5, tranche 5c, ADR-021 D10), dans `market-engine` : **ReportLab 5.0.1** (BSD ; version du 20/08/2026 ; rapport PDF d'un backtest : vrai texte, ordre de lecture, métadonnées, graphique vectoriel), qui apporte **Pillow 13.0.0** (MIT-CMU ; passée de 12.3.0 à 13.0.0 le 07/11/2026 pour corriger une alerte de `pip-audit`, Phase 12, `docs/audit-securite.md`). Pour les tests et mypy : **pypdf 6.20.1** (BSD-3 ; version du 12/10/2026 ; lecture du texte des rapports produits) et **types-reportlab 5.0.0.20261008** (Apache-2.0 ; annotations de type de typeshed). Toutes gratuites et maintenues ; aucune police embarquée (les polices standard du PDF suffisent).

Ajoutées le 03/11/2026 (Phase 7, tranche 7a, ADR-028), dans `ai-service` : NumPy, pandas, scikit-learn, statsmodels, `xgboost-cpu`, torch (processeur), shap, lime aux versions du tableau ci-dessus ; **`mlflow-skinny` 3.17.2** (Apache-2.0 ; le client MLflow sans le serveur ni son interface : le serveur tourne déjà dans son image) ; redis-py 8.1.0 (progression des calculs longs) ; httpx2 2.16.0 à l'exécution (historique lu chez market-engine). lime apporte scikit-image et matplotlib (dépendances indirectes, figées dans `uv.lock`). torch passe de 2.14.1 à **2.15.0** (version la plus récente résolue par uv au verrouillage du 03/11/2026, sur l'index CPU comme sur PyPI). Sous macOS, XGBoost demande la bibliothèque OpenMP : `brew install libomp` (README, prérequis). Nouveau paquet du dépôt **`floorlight-audit`** (`libs/audit`, 0.1.0) : boîte d'envoi du journal d'audit et sa livraison à core-api (ADR-007 D12), partagée par les services Python ; même pile que `floorlight-jobs` (SQLAlchemy, httpx2).

Ajoutée le 05/11/2026 (Phase 7, tranche 7d, ADR-028 D12), dans `ai-service` : **SciPy 1.18.1** (BSD-3-Clause ; optimisation sous contraintes de Markowitz). Elle était déjà présente par scikit-learn et statsmodels : la déclarer fixe la dépendance directe.

Ajoutées le 06/11/2026 (Phase 8, tranche 8e, ADR-037 D8), dans `risk-lab` : **ReportLab 5.1.0** (rapport PDF d'un stress test) et, pour ses tests, **pypdf 7.0.0** et `types-reportlab`. `market-engine` garde ReportLab 5.0.1 et pypdf 6.20.1 : chaque service fige les siennes dans son `uv.lock`, et aucun code n'est partagé entre les deux rapports.

Ajoutée le 06/11/2026 (Phase 9, tranche 9b, ADR-038 D4), dans `risk-lab` : **lime 0.2.0.1** (contrôle des explications de la prime), déjà présente dans `ai-service`.

Ajoutée le 06/11/2026 (Phase 9, tranche 9e, ADR-038 D7), dans `risk-lab` : **chainladder 0.10.1** (MPL-2.0 ; triangles publiés et erreur de Mack), qui apporte `numba`, `llvmlite`, `sparse` et `patsy`.

Ajoutées le 06/11/2026 (Phase 7, tranche 7e, ADR-028 D13), dans `ai-service` : **Gymnasium 1.4.0** (MIT ; l'environnement de l'agent) et **Stable-Baselines3 2.9.2** (MIT ; PPO et DQN).

Ajoutées le 06/11/2026 (Phase 8, tranche 8b, ADR-037), dans `risk-lab` : NumPy et pandas aux versions du tableau ci-dessus (estimation des sensibilités) ; `floorlight-jobs` (calculs longs) ; pour les tests, Hypothesis et Testcontainers, comme dans les autres services.

Ajoutées le 06/11/2026 (Phase 8, tranche 8d, ADR-037 D7), dans `risk-lab` : scikit-learn, shap et `mlflow-skinny` aux versions du tableau ci-dessus.

Ajoutées le 05/11/2026 (Phase 7, tranche 7c, ADR-028 D10), dans `ai-service` : **transformers 5.22.1** (Apache-2.0 ; FinBERT et la traduction du jeu de sentiment), **sentencepiece 0.2.2** (Apache-2.0) et **sacremoses 0.2.0** (MIT), nécessaires au modèle de traduction. Le modèle FinBERT n'est pas dans l'image : il est téléchargé dans le volume `ai-models`. Ajouté le 14/11/2026 (ADR-078 D2), sans nouvelle dépendance : le modèle **intfloat/multilingual-e5-small** (MIT, révision `614241f622f53c4eeff9890bdc4f31cfecc418b3`, 470 Mo), lu par transformers dans ai-service pour la recherche par le sens de Dali, téléchargé lui aussi dans le volume `ai-models`.

Ajoutée le 31/10/2026 (refonte visuelle 2, ADR-022 D7), dans `market-engine` : **pycountry 26.2.16** (LGPL-2.1, version du 17/02/2026, utilisée comme bibliothèque, sans modification) : la table officielle ISO 3166-1, pour relier le code alpha-3 de la Banque mondiale au code numérique des contours de la carte de l'inflation.

### Frontend (`apps/web`)

| Domaine | Paquets |
|---|---|
| Base | React **19.3.1** · Vite **8.3.5** + `@vitejs/plugin-react` 6.1.2 · TypeScript **6.0.3** |
| Navigation et données | React Router **8.5.0** · TanStack Query **5.105.0** · Zustand **5.0.16** |
| Formulaires | react-hook-form **7.91.0** · `@hookform/resolvers` **5.9.2** · zod **4.6.7** |
| Interface | Tailwind CSS **4.3.3** (`@tailwindcss/vite`) · `radix-ui` **1.8.1** · lucide-react **1.61.0** |
| Graphiques | lightweight-charts **5.2.1** · echarts **6.1.0** · three **0.186.1** + `@types/three` **0.186.0** (la planète en 3D, EXT-11 ; la 0.187.0 est trop récente pour être figée) |
| Polices | Bodoni Moda (titres de tout le site et partie publique, ADR-064), Atkinson Hyperlegible Next et Mono (application, ADR-054), Caveat Brush (accueil, ADR-063) ; Newsreader retirée le 12/11/2026 : fichiers de Fontsource **5.3.0** copiés dans `public/fonts/` avec leur licence SIL OFL 1.1, pour une adresse stable préchargée page par page (ADR-063 D3, 12/11/2026) ; les paquets `@fontsource-variable/*` sont retirés |
| Client API | **orval 8.45.0** : génère depuis OpenAPI les hooks TanStack Query, les schémas zod et les mocks de test |
| Qualité | Vitest **5.0.5** · Testing Library React 16.3.3 · jest-dom 7.0.1 · Playwright **1.64.1** · ESLint **10.13.0** + typescript-eslint 8.72.1 · Prettier **3.9.10** |

Ajoutées en Phase 1 (ADR-004) : polices auto-hébergées `@fontsource-variable/bricolage-grotesque`, `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono` **5.3.0** ; `@axe-core/playwright` **4.14.0** (accessibilité) ; jsdom **30.1.3**, `@testing-library/user-event` **14.6.8**, `@vitest/coverage-v8` **5.0.5** (tests) ; `eslint-plugin-react-hooks` **7.1.1**, `eslint-plugin-react-refresh` **0.5.7**, `globals` **17.13.0**. **Non utilisé :** `eslint-plugin-jsx-a11y` (6.10.2 n'accepte pas ESLint 10) — l'accessibilité est vérifiée par axe-core. lightweight-charts et echarts seront installés dans la phase qui les utilise, aux versions ci-dessus. **Phase 3 (tranche 3)** : lightweight-charts **5.2.1** installé pour le graphique de la fiche actif (ADR-007 D10).

Ajoutées en Phase 2 : react-hook-form **7.91.0**, zod **4.6.7**, `@hookform/resolvers` **5.9.2** (et non 6.0.0, publiée le 19/10/2026 : trop récente pour être figée, la 5.9 prend déjà en charge zod 4) ; **qrcode 1.5.4** et `@types/qrcode` **1.5.6** (QR code de la double authentification, dessiné dans le navigateur : le secret ne passe par aucun service tiers).

Ajoutée le 29/10/2026 (feuille de route vers la Phase 5, étape 2, système de mouvement) : **motion 14.2.0** (Motion pour React, licence MIT ; version du 13/10/2026, la plus récente publiée depuis plus de deux semaines : la 14.7.1 date du 27/10/2026). Chargée dans sa version légère (`LazyMotion` + `domAnimation`, composants `m`), configurée une fois (`MotionProvider`) pour respecter `prefers-reduced-motion`. Les transitions de page n'en dépendent pas : elles passent par le composant `<ViewTransition>` de React 19.3, que React Router 8 déclenche à chaque navigation (son ancienne option `viewTransition` est dépréciée).

Ajoutées le 29/10/2026 (étape 2, « La planète des marchés », EXT-11) : **d3-geo 3.1.1** et **topojson-client 3.1.0** (ISC ; projection Equal Earth, cercles et arcs de grand cercle), **world-atlas 2.0.2** (ISC ; terres de Natural Earth 1:110m, domaine public) ; types `@types/d3-geo` 3.1.0, `@types/topojson-client` 3.1.5, `@types/topojson-specification` 1.0.5, `@types/geojson` 7946.0.16. Chargées seulement avec la carte (import différé).

Ajoutées le 29/10/2026 (étape B, page d'accueil signature, ADR-015 D7) : **lenis 1.3.27** (MIT ; version du 15/10/2026 ; défilement doux des pages publiques, coupé avec `prefers-reduced-motion`) et **katex 0.19.0** (MIT ; version du 01/10/2026 ; la 0.19.1 du 23/10/2026 a moins de deux semaines ; formules du GBM et de la VaR, chargées avec leur chapitre, feuille de style `katex-swap.min.css` : polices en `font-display: swap`). Three.js et GSAP sont écartés (ADR-015 D7).

Pourquoi TypeScript **6.0.3** et pas 7.0 : TypeScript 7 (nouveau compilateur en Go) ne fournit pas encore l'API utilisée par typescript-eslint, qui n'accepte que TypeScript < 6.1.

**Attribution TradingView** (licence Apache-2.0 de lightweight-charts) : la licence demande la mention de la NOTICE et un lien vers <https://www.tradingview.com/> sur une page accessible aux utilisateurs ; le logo sur le graphique n'est qu'une façon de donner ce lien. Les deux sont sur la page « Sources », avec les licences des autres bibliothèques ; le logo est retiré des graphiques (`attributionLogo: false`, demande du 26/12/2026).

### Infrastructure (images Docker)

| Image | Tag | Support |
|---|---|---|
| PostgreSQL | `postgres:18.6-alpine` | jusqu'au 14/11/2030 ; fournit `uuidv7()` |
| Redis | `redis:8.10.3-alpine` | licence AGPLv3 (libre, sans contrainte pour un usage non modifié) ; alternative Valkey 9.1 (BSD) notée |
| MLflow | `ghcr.io/mlflow/mlflow:v3.17.2` | |
| Mailpit | `axllent/mailpit:v1.32.0` | |
| Prometheus | `prom/prometheus:v3.13.5` | **LTS** jusqu'au 31/07/2027 |
| Grafana | `grafana/grafana:13.2.4` | |
| Base Java | `eclipse-temurin:21-jre` (tag figé à la Phase 1) | |
| Base Python | `python:3.14-slim` (tag figé à la Phase 1) | |
| Base Node | `node:26-alpine` | |

## 4. Maven ou Gradle

| | Maven 3.9 | Gradle 9.8 |
|---|---|---|
| Lisibilité | `pom.xml` déclaratif, verbeux mais sans code | script Kotlin, plus court mais plus libre |
| Habitude des étudiants | outil vu en cours de Spring Boot | moins courant |
| Vitesse | correcte | plus rapide (cache, build incrémental) |

**Choix : Maven** (un projet par service, `gateway` et `core-api`, chacun avec son wrapper `mvnw` figé sur 3.9.16), pour lire la configuration sans apprendre un langage de build et construire chaque image indépendamment.

## 5. Politique de mise à jour

- Toutes les versions sont figées : `pom.xml` (BOM Boot et Cloud), `uv.lock`, `package-lock.json`, tags Docker exacts.
- Dependabot (GitHub) propose chaque semaine les correctifs ; une montée de version **mineure** ou **majeure** passe par un nouvel ADR.
- Boot 4.2 sort le 30/11/2026 : montée possible début 2027 quand Spring Cloud 2026.0 sera stable, **non obligatoire** (4.1 couvre l'année).

## 6. Risques connus

| Risque | Parade |
|---|---|
| `lime` n'est plus maintenu (dernière version 2020) | il s'installe en 3.14 ; LIME reste un complément de SHAP (CLAUDE.md §4), on l'isole dans un adaptateur remplaçable |
| Stable-Baselines3 testé officiellement jusqu'à Python 3.13 | pur Python, s'installe en 3.14 ; test d'entraînement court dans la CI |
| Images Python lourdes (CUDA tiré par défaut par torch et xgboost) | index CPU de PyTorch et `xgboost-cpu`, images multi-stage |
| Le BOM Spring Cloud tire Resilience4j 2.3.0 | version 2.4.0 forcée dans le `pom.xml` parent |
| Node 26 n'est LTS qu'à partir du 28/10/2026 | aucun impact pratique (2 jours) |
| Docker Desktop limité à ~8 Go de mémoire | passer à 10–12 Go (la machine en a 24) |

## 7. Conséquences

- Phase 1 initialise chaque projet avec exactement ces versions.
- Toute nouvelle dépendance est ajoutée à cet ADR (ou à un nouvel ADR si elle change un choix).

Ajoutés le 07/11/2026 (Phase 12, NFR-06), pour mesurer la couverture du domaine : **JaCoCo 0.8.15** (EPL-2.0 ; version du 04/06/2026, la 0.8.16 du 26/10/2026 a moins de deux semaines), **pytest-cov 7.1.0** (MIT ; version du 21/03/2026) et **coverage.py 7.16.2** (Apache-2.0 ; version du 27/09/2026). Seuil : 80 % des lignes sur `domain/` (et `ml/` pour ai-service et risk-lab), contrôlé par `task check` et par la CI.

Ajoutée le 18/11/2026 (EXT-172, ADR-095 D5), dans le groupe de développement de `risk-lab` et dans `libs/datasets` : **defusedxml 0.7.1** (PSF ; lecture sûre du classeur XLSX de l'ESRB par la commande `build_eba_panel`, jamais dans l'image) et, pour mypy, **types-defusedxml 0.7.0.20260504** (Apache-2.0, typeshed).

