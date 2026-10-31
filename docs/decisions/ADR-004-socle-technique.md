# ADR-004 — Socle technique de la Phase 1

- **Statut :** accepté le 26/10/2026 (décisions prises en autonomie pendant la Phase 1, CLAUDE.md §14)
- **Exigences concernées :** NFR-02, NFR-03, NFR-04, NFR-05, NFR-06, NFR-07, NFR-08, UI-01, SEC-06
- **Documents liés :** [ADR-001](ADR-001-stack.md), [ADR-002](ADR-002-architecture.md), [`docs/architecture.md`](../architecture.md)

Cet ADR regroupe les choix de mise en œuvre faits en construisant le socle. Aucun ne change l'architecture de l'ADR-002 ; tous sont réversibles.

---

## 1. Observabilité commune des services Python : `libs/observability`

| | |
|---|---|
| **Problème** | Les trois services Python ont besoin exactement des mêmes logs JSON, du même correlation-id et des mêmes métriques (NFR-05). Les copier trois fois créerait trois versions qui divergent. |
| **Options** | (a) copier le code dans chaque service ; (b) un paquet partagé dans `libs/`, comme le modèle d'exécution (ADR-002 D7) ; (c) une bibliothèque externe (structlog, prometheus-fastapi-instrumentator). |
| **Choix** | **(b)** `libs/observability` : ~150 lignes lisibles, testées (22 tests), une ligne pour l'activer (`instrument_app(app)`). |
| **Pourquoi pas (c)** | les noms de métriques ne seraient pas ceux de Spring Boot : il faudrait deux tableaux Grafana. |

Conventions communes à **tous** les services, Java et Python :

| Sujet | Convention |
|---|---|
| Logs | une ligne JSON par événement ; Java : format ECS de Spring Boot ; Python : `timestamp`, `level`, `service`, `logger`, `message` ; champ **`correlationId`** partout |
| Journal d'accès | une ligne `floorlight.access` par requête : `method`, `path`, `status`, `durationMs` ; les appels `/health` et `/metrics` ne sont pas journalisés |
| Correlation-id | en-tête `X-Correlation-Id` ; accepté seulement s'il contient lettres, chiffres et tirets (≤ 64 caractères), sinon remplacé : un client ne peut pas injecter de fausses lignes de log |
| Métriques | histogramme **`http_server_requests_seconds`** (`method`, `uri`, `status`), nom identique à Spring Boot : un seul tableau Grafana |
| État d'un service | `GET {préfixe}/health` → `{status, service, version, checks}` ; **503** si une dépendance est en panne ; même forme pour `core-api` (`/api/v1/health`) |

Le routeur FastAPI déclare lui-même son préfixe (`APIRouter(prefix=...)`) : FastAPI 0.162 inclut les routeurs de façon paresseuse, et c'est la seule façon d'obtenir le chemin complet de la route dans les métriques.

## 2. Pannes : des codes HTTP justes et rapides

Vérifiés en arrêtant réellement la base puis un service (voir `docs/captures/phase-1/`) :

| Situation | Avant correction | Après |
|---|---|---|
| Base arrêtée, `core-api` | réponse au bout de 30 s, le gateway coupait en **504** | **503** « base en panne » en 2 s (`hikari.connection-timeout: 2000`) |
| Service arrêté | gateway : **500** Internal Server Error | **503** « momentanément indisponible » (`UpstreamUnavailableHandler`) |

Chaque correction est couverte par un test qui reproduisait d'abord le problème (`DatabaseOutageIntegrationTest`, `GatewayUpstreamDownTest`).

## 3. Interface web

| Sujet | Choix | Raison |
|---|---|---|
| Accès à l'API | le conteneur **web (Nginx)** relaie `/api` et `/ws` vers le gateway ; en développement, Vite fait de même | une seule origine pour le navigateur : pas de CORS, cookies simples ; le navigateur ne parle toujours qu'au gateway |
| Ports | conteneur web **5173**, Vite en développement **5174**, MLflow **5050** (5000 est souvent pris par AirPlay sur macOS) | éviter les conflits |
| En-têtes | CSP stricte sur les pages (aucun script en ligne ; styles en ligne autorisés pour Radix UI), `X-Frame-Options: DENY`, `nosniff` | SEC-06 |
| Polices | auto-hébergées (`@fontsource`), pas d'appel à Google Fonts | CSP `font-src 'self'`, aucune fuite vers un tiers, fonctionne hors ligne |
| Client API | **orval** (hooks TanStack Query + `fetch`) ; contrats dans `apps/web/openapi/` (versionnés) ; code généré **non versionné**, régénéré avant lint, tests et build | CLAUDE.md §5 : jamais écrit à la main |
| Erreurs API | `ApiError` (statut, corps, correlation-id) pour tout statut ≥ 400 **et** pour une réponse 200 qui n'est pas du JSON | un écran affiche un état d'erreur, jamais des données incohérentes |
| Chargement | chaque écran construit est chargé à la demande (`lazy`) | le premier chargement reste léger (150 Ko compressés) |
| Écrans pas encore construits | `PlannedScreen` : titre, exigences, phase prévue | aucune fausse donnée (règle d'or 6) |

## 4. Accessibilité des couleurs (NFR-02, NFR-04)

Le test `tokens.test.ts` calcule les contrastes WCAG de chaque thème. Constat : **en thème clair, les couleurs sémantiques de docs/02 (gain, perte, alerte, info, accent) n'atteignent que 3 à 4,1:1** sur les fonds clairs. C'est suffisant pour une icône ou un grand texte (3:1), pas pour du texte courant (4,5:1). 

**Choix :** les valeurs de docs/02 sont gardées telles quelles ; on ajoute des variantes **`--*-text`**, utilisées quand une de ces couleurs colore du texte. Elles sont identiques en thème sombre et assombries juste assez en thème clair (≥ 4,6:1). 

| Token texte (thème clair) | Valeur | Contraste minimal |
|---|---|---|
| `--accent-text` | `#905F18` | 4,64 |
| `--gain-text` | `#0D785C` | 4,62 |
| `--loss-text` | `#C62C2C` | 4,69 |
| `--warning-text` | `#9F550E` | 4,71 |
| `--info-text` | `#2B67C3` | 4,65 |

**Proposition à valider :** ajouter ces variantes à `docs/02` §3 (que je ne modifie pas sans accord).

**Décision du 28/10/2026 (étape A, demandée par l'utilisateur) : interface simplifiée.**

- La palette pour daltoniens, le Mode Pro et le panneau de préférences sont **retirés** : code, tokens, tests, API et base (migration Flyway `V7` qui supprime `interface_mode` et `is_colorblind_palette`). Les migrations déjà appliquées (`V3`) restent intactes : elles sont l'historique de la base, et les réécrire casserait les bases existantes.
- **Une seule palette gain / perte** ; la couleur n'est jamais le seul signal (flèches ▲ ▼, signes + / −). Les variantes `--*-text` du thème clair restent.
- **Un bouton de thème** (soleil / lune) dans la barre du haut et sur les pages publiques. Le choix est enregistré dans le navigateur et dans le profil (`theme` vide = pas encore choisi) ; sans choix, le thème du système s'applique, y compris avant la connexion. Un petit script externe (`public/theme-init.js`) applique le thème avant le premier affichage : la politique de sécurité interdit les scripts en ligne.
- **Un seul mode, guidé** pour tous ; les raccourcis clavier restent pour les utilisateurs avancés. Les bulles « C'est quoi ? » lisent un glossaire central (EXT-08).
- La palette Okabe-Ito des **séries** de graphiques (6 couleurs distinctes, aussi pour les daltoniens) est gardée : elle ne sert pas aux gains et pertes.

L'accessibilité est vérifiée par **axe-core dans Playwright** (WCAG 2.2 A et AA, sur les deux thèmes) plutôt que par `eslint-plugin-jsx-a11y`, qui ne prend pas encore en charge ESLint 10.

## 4 bis. Temps de réponse de l'API mesuré en continu (NFR-01, 29/10/2026)

- **Au gateway**, seul point d'entrée : histogrammes Micrometer de `http.server.requests` (déjà publiés) ; règle Prometheus `floorlight:api_latency_seconds:p95_5m` (95e centile sur 5 minutes, hors WebSocket et santé) et alerte `ApiLatencyP95AboveTarget` au-delà de 300 ms pendant 10 minutes (`infra/prometheus/rules.yml`, vérifiées par `promtool`) ; tuile dédiée dans Grafana « Santé de la plateforme ».
- **À chaque CI**, sur la plateforme réelle : le parcours `e2e/api-latency.spec.ts` (nouveau client, portefeuille de deux positions) lit vingt fois chacune des vingt lectures des écrans à travers le gateway, comme le navigateur, à un rythme sous le quota par utilisateur ; il échoue si le 95e centile d'une lecture, ou de l'ensemble, atteint 300 ms, et joint le relevé (`latence-api.json`).
- **Hors calculs longs** : le rapport de risque et la performance, calculés à la demande, sont mesurés aussi (ce ne sont pas des calculs longs) ; les calculs longs (entraînement, backtesting, stress tests) seront des jobs asynchrones avec progression (Phase 5).
- **Premier passage en CI (29/10/2026)** : sur le runner GitHub (2 processeurs et 7,7 Go pour toute la plateforme et le navigateur, relevé le 29/10/2026 par l'étape « Machine de la CI » ; « 4 processeurs » était écrit ici par erreur), le 95e centile du rapport de risque a atteint 374 ms puis 323 ms (35 ms en local), celui de la performance 327 ms. Cause : market-engine lisait l'historique symbole par symbole (23 requêtes SQL par rapport, cinq décimaux construits par bougie) et cherchait le taux sans risque en classant toute la table macroéconomique. Corrigé à la cause, sans toucher au seuil : clôtures journalières de tous les symboles lues en une requête (`CandleRepository.load_daily_closes`, mêmes journées que le graphique D1, vérifié par test), dernier taux directeur lu seul (`MacroRepository.latest_of`). Calcul du risque dans market-engine : 16 → 7 ms ; de bout en bout en local, p50 du risque 35 → 24 ms, de la performance 29 → 20 ms.
- Écarté : un outil de charge dédié (k6, Gatling) : il mesurerait la tenue en charge, pas l'objectif tel qu'il est écrit (le temps de réponse vu par un utilisateur), et ajouterait un outil à la chaîne.

## 4 ter. Budget de régression de la latence et vérifications de santé légères (NFR-01, 29/10/2026)

**Décision de l'utilisateur** (problème ouvert n° 10 de la Phase 4) : garder le seuil de 300 ms et ajouter un budget de régression en CI : échec si le 95e centile d'une lecture augmente de plus de 30 % par rapport au relevé de référence enregistré.

**Constat avant de construire le budget.** Les relevés joints aux rapports des trois dernières CI montraient un 95e centile très instable d'une exécution à l'autre, pour un même code : `/api/v1/me` à 98 ms puis 241 ms dans la même exécution (le parcours relancé), le rapport de risque à 336 ms puis 244 ms. La CI du commit de documentation qui a suivi la correction de la Phase 4 n'était verte que grâce à la relance automatique du parcours de latence : le premier essai dépassait 300 ms. Un budget de 30 % sur une mesure aussi bruitée échouerait sans régression.

**Cause, mesurée.** Dans market-engine, le rapport de risque ne coûte que 11 ms (95e centile 12 ms, mesuré dans le conteneur). Le bruit venait des vérifications de santé de Docker, lancées toutes les 10 à 15 s dans chaque conteneur :

| Vérification | Processeur par appel | Fréquence |
|---|---|---|
| `market-feed` : module Python qui relisait le battement de cœur dans Redis | 426 ms | 10 s |
| `news-feed` : idem | 434 ms | 15 s |
| market-engine, ai-service, risk-lab, MLflow : `python -c "import urllib.request…"` | 110 à 125 ms | 10 s |

Soit des pics réguliers de 0,1 à 0,4 s de processeur : sur la machine de la CI, qui fait tourner toute la plateforme, le navigateur et les tests, chaque pic retarde les requêtes en cours, quelle que soit la lecture.

**Correction à la cause** (aucun seuil, aucun délai ni aucune relance modifiés) :

- `market-feed` et `news-feed` touchent un fichier juste après avoir écrit leur battement de cœur dans Redis (`app/workers/heartbeat_file.py`, variable `HEARTBEAT_FILE`) ; Docker vérifie seulement sa date (`find -newermt '-30 seconds'`, 2 minutes pour `news-feed`) : **1 ms**. Le sens ne change pas : un fichier récent prouve que le processus tourne et que Redis a accepté son battement de cœur. Les deux anciens modules de vérification sont retirés.
- Les services HTTP sont vérifiés par une requête écrite par bash (`/dev/tcp`), sans lancer Python : **3 ms**. La réponse doit commencer par un statut 200 ; un chemin inconnu (404) ou un port fermé est refusé (vérifié).
- Le parcours mesure **40 fois** chaque lecture au lieu de 20 : le 95e centile écarte alors les deux mesures les plus lentes, et non une seule.

**Budget** (`e2e/latency-budget.ts`, contrôlé par `e2e/api-latency.spec.ts`) :

- le 95e centile de chaque lecture, et de l'ensemble, ne dépasse pas $\max(1{,}30 \times \text{référence},\ \text{référence} + 40\ \text{ms})$. Le plancher de 40 ms est l'écart le plus grand mesuré entre deux exécutions du même commit après la correction (36 ms, ci-dessous) : sans lui, une lecture de 70 ms échouerait pour 22 ms de plus, sans aucune régression. Pour les lectures lentes (rapport de risque, performance), c'est la règle des 30 % qui s'applique ;
- une lecture absente de la référence (nouvelle) n'a que le seuil de 300 ms, jusqu'au prochain relevé ;
- **contrôlé seulement en CI**, sur la machine où la référence est prise ; en local, la comparaison est jointe au relevé sans faire échouer le parcours (un poste et le runner ne sont pas comparables) ;
- la référence, `apps/web/e2e/latence-reference.json`, vient toujours d'une exécution **réussie** de la CI dont le job « Plateforme réelle » a été lancé **au moins deux fois** (relancé une fois) : `task perf:reference RUN=<numéro>` télécharge les rapports de toutes les tentatives, refuse une exécution en échec, une seule tentative ou un parcours de latence relancé, et garde pour chaque lecture le 95e centile le plus lent ; la variation normale d'une exécution à l'autre est ainsi dans la référence. On ne la renouvelle qu'après un changement voulu (une lecture ajoutée, un calcul enrichi), jamais pour faire passer un contrôle (règle d'or 12) ;
- la machine de la CI est décrite à chaque exécution (étape « Machine de la CI » : processeurs et mémoire).

**Mesures en CI après la correction** (exécution 40848464239, commit `fdd6c03`, deux tentatives ; machine : 2 processeurs, 7,7 Go) :

| Lecture | 95e centile avant (trois CI, 20 mesures) | Après, tentative 1 | Après, tentative 2 |
|---|---|---|---|
| rapport de risque | 244 à 374 ms | 183 ms | 209 ms |
| performance | 230 à 327 ms | 155 ms | 177 ms |
| `/api/v1/me` | 98 à 241 ms | 73 ms | 82 ms |
| toutes les lectures | 129 à 174 ms | 125 ms | 125 ms |

Aucun parcours relancé dans les deux tentatives (67 parcours réels chacune). Écart le plus grand entre les deux tentatives : 36 ms (`/api/v1/market/markets`, 118 puis 82 ms), d'où le plancher de 40 ms. Référence enregistrée le 29/10/2026 à partir de ces deux tentatives.

**Écarté** : relever le seuil ou multiplier les relances (contraire à la règle d'or 12) ; comparer la médiane plutôt que le 95e centile (plus stable, mais ce n'est pas l'objectif écrit) ; une référence prise sur le poste de développement (machine différente de celle du contrôle) ; une référence prise sur une seule tentative (son 95e centile peut tomber bas par chance, et le budget échouerait ensuite sans régression) ; espacer les vérifications de santé à 30 s (moins de pics, mais chacun aussi lourd, et une panne vue trois fois plus tard).

## 4 quater. Tours d'échauffement du relevé de latence (NFR-01, 29/10/2026)

**Constat.** La CI du commit `ac7bd7e` (exécution 40857586759) est verte, mais le parcours de latence n'est passé qu'à sa relance automatique. Au premier essai, `/api/v1/me/preferences` avait un 95e centile de 136 ms, pour un budget de 107 ms (référence 67 ms). Or ce commit ne touchait que l'interface : aucune lecture de l'API n'avait changé.

**Cause, mesurée** dans la trace Playwright du premier essai (gardée en cas d'échec) :

- en CI, ce parcours est le premier lancé sur la plateforme qui vient de démarrer ;
- ses deux premiers tours (4,4 premières secondes) sont lents pour **toutes** les lectures (113 à 313 ms) : les JVM du gateway et de core-api compilent encore leur code à la volée et ouvrent leurs premières connexions ;
- avec 40 mesures, le 95e centile est la troisième mesure la plus lente ; pour `/me/preferences`, deux des trois plus lentes (135 et 138 ms) venaient de ces deux tours ;
- la machine n'était pas plus lente : la médiane des 50e centiles (32 ms) est celle des deux tentatives de la référence (35 et 37 ms). La relance, sur une plateforme déjà chaude, donne 22 ms.

**Correction** : trois tours d'échauffement, non comptés, avant les 40 mesures (`WARM_UP_ROUNDS`, noté `warmUpRounds` dans le relevé). C'est la méthode de tout banc de mesure : un démarrage à froid arrive une fois par déploiement, ce n'est pas le temps de réponse établi que vise NFR-01. Le seuil de 300 ms, le budget de 30 %, le plancher de 40 ms, le nombre de mesures et la relance ne changent pas.

**Référence renouvelée** avec cette méthode : c'est un changement voulu de la mesure, admis par le §4 ter (exécution 40864139398, commit `1c6cf16`, deux tentatives, aucun parcours relancé ; `task perf:reference`).

- Résultat : 95e centile global 120 ms au lieu de 125 ; 14 lectures sur 20 plus basses (rapport de risque 169 au lieu de 209 ms, ordres 68 au lieu de 102 ms) ; 6 plus hautes, de 5 à 25 ms (`/api/v1/me` 107 au lieu de 82 ms).
- Le budget n'est donc **pas** plus strict partout : d'une exécution à l'autre, le 95e centile d'une même lecture varie encore jusqu'à une trentaine de millisecondes, ce que le plancher de 40 ms couvre. L'échauffement retire la cause qui faisait échouer le contrôle (la mise en route mesurée), pas ce bruit-là.
- Le script de relevé écrit maintenant l'archive téléchargée directement dans un fichier : avec les traces et les captures, elle dépassait la mémoire tampon de 64 Mo.

**Écarté** : relever la référence avec l'ancienne méthode (elle garderait le hasard de la mise en route) ; lancer ce parcours en dernier (il dépendrait de l'ordre des fichiers, et les autres parcours laissent des données et des tâches de fond) ; un plancher plus haut (ce serait affaiblir le contrôle, règle d'or 12).

## 4 quinquies. Le relevé de latence passe seul, avant les autres parcours (NFR-01, 31/10/2026)

**Constat.** Sur un poste, `task test:e2e:stack` a échoué deux fois (30 et 31/10/2026) sur le 95e centile de `/api/v1/portfolios/{id}/risk` : 321 puis 323 ms pour 300. Le 31/10, `/performance` (317 ms) et `/market/markets` (372 ms) dépassaient aussi, et presque toutes les lectures avaient un 95e centile de 80 à 130 ms pour une médiane d'environ 20 ms.

**Cause, mesurée** : sur un poste, Playwright lance deux navigateurs en parallèle sur la plateforme réelle. Le relevé tournait donc à côté d'un autre parcours, qui chargeait les mêmes services. Lancé seul, au même moment et sur la même plateforme : 95e centile global 55 ms (144 en parallèle), route du risque 148 ms (323). En CI, un seul navigateur tourne et ce fichier passe le premier : sa référence a été prise ainsi, sans charge à côté.

**Correction** : sur la plateforme réelle, un projet Playwright `latency` ne contient que ce parcours ; les deux autres projets en dépendent et ne commencent qu'après lui. Le relevé est donc seul partout, au poste comme en CI, et toujours le premier. Les seuils, le budget, l'échauffement et la référence ne changent pas.

- Un fichier lancé à part (`task test:e2e:stack -- e2e/x.spec.ts`, `task test:e2e:gateway`) passe `--no-deps` : le relevé n'est pas rejoué pour lui.
- Conséquence : si le relevé échoue (après sa relance en CI), les autres parcours ne sont pas lancés. L'exécution est déjà rouge, et ce qu'elle dit d'abord, c'est que l'API est trop lente.

**Écarté** : un seul navigateur pour tous les parcours locaux (deux fois plus long, pour protéger un seul fichier) ; relancer jusqu'au succès (masquerait la cause, règle d'or 12).

## 5. Autres choix

| Sujet | Choix |
|---|---|
| Java | un projet Maven **par service** (`gateway`, `core-api`), chacun avec son wrapper figé sur Maven 3.9.16 : chaque image se construit seule |
| Format Java | Spotless + palantir-java-format, vérifié à chaque `verify` |
| Événements Spring Modulith | tables `event_publication` et `event_publication_archive` créées par Flyway (V2), reprises du script officiel de Spring Modulith 2.1 |
| PostgreSQL | script d'initialisation **exécutable** (sinon Docker Desktop sur macOS échoue en « bad interpreter ») ; délai de grâce de 60 s au premier démarrage |
| Client de test Python | `httpx2` (successeur de httpx, recommandé par Starlette 1.10) |
| MLflow | stockage SQLite et artefacts dans un volume ; un seul processus serveur et tâches serveur désactivées (`MLFLOW_SERVER_ENABLE_JOB_EXECUTION=false`) : 352 Mo au lieu de 2,1 Go, suivi des entraînements et registre intacts |
| `task seed` | existe mais ne charge rien en Phase 1 (les comptes par rôle arrivent en Phase 2) ; la commande le dit clairement |
