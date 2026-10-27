# Journal de bord

> Mis à jour à la fin de chaque étape (CLAUDE.md, règle d'or 9). Entrée la plus récente en haut.
> Structure de chaque entrée : **Fait** · **En cours** · **Prochaine étape** · **Problèmes ouverts**.

---

## 27/10/2026 — Migration du dépôt vers le compte daliabidi03

### Fait

- Dépôt privé **`daliabidi03/floorlight`** créé (description : « Floorlight — simulateur de salle de marché pédagogique, projet intégré ESPRIT 2026-2027 ») ; `origin` pointe dessus ; `main` poussé (seule branche, aucun tag).
- L'ancien dépôt `MedAlli26/floorlight` n'avait ni secret, ni variable, ni environnement GitHub Actions : rien à recréer. Il n'est **pas supprimé** (à archiver ou supprimer par son propriétaire).
- GitHub Actions actif sur le nouveau dépôt ; CI relancée et vérifiée.
- Références mises à jour : `README.md` (clonage), `CLAUDE.md` §6.
- `CLAUDE.md` : règles d'or 11 à 13 (ordre strict, zéro raccourci, relecture du PDF d'origine à chaque fin de phase).

---

## 27/10/2026 — Clôture des points ouverts de la Phase 1

### Fait

- **Contrastes du thème clair** : solution de l'ADR-004 §4 validée et reportée dans `docs/02` §3 (variantes `--*-text` pour le texte, couleurs de base pour les éléments visuels, cas du daltonien clair). Le code les utilisait déjà partout ; un test garde-fou (`semantic-text-colors.test.ts`) échoue désormais si une couleur de base colore du texte ailleurs que sur une icône décorative. La page `/design` montre aussi `--warning-text` et `--info-text`.
- **`.gitignore`** : `.vscode/` ignoré en entier ; plus aucun fichier non suivi.
- **REF-01 ✅** : inscription sur Investopedia Simulator (26/10/2026), 3 captures avec README (`docs/captures/ref-01/`), analyse dans `docs/benchmark.md` §6 (parcours, observations, 7 points forts, 9 points faibles, 12 réponses de Floorlight).
- **Nom Floorlight** : package Java `tn.esprit.salledemarche` → `tn.esprit.floorlight` (core-api et gateway, `git mv`), titres de `CLAUDE.md` et `docs/02`. Aucune trace de « Halqa » ; conteneurs, images, Grafana, OpenAPI, pyproject et CI déjà nommés Floorlight. « Simulateur de salle de marché » ne reste qu'en description (sous-titre, sur-titre de l'accueil, À propos).
- `task check` vert après le renommage (130 tests web, 29 core-api, 25 gateway, 52 Python, 32 Playwright, 6 images) ; plateforme redéployée, 12 conteneurs en bonne santé.
- Dépôt GitHub vérifié : `MedAlli26/floorlight`, **privé**, nom déjà correct (migré le 27/10/2026 vers `daliabidi03/floorlight`, voir l'entrée suivante).

### Prochaine étape

- Phase 2 — Identité, sécurité, rôles, audit.

### Problèmes ouverts

| # | Sujet | Action attendue |
|---|---|---|
| 1 | Le titre de `docs/01` porte encore « Floorlight (Simulateur de Salle de Marché) » ; le critère de REF-01 cite `docs/benchmark/` alors que les captures sont dans `docs/captures/ref-01/` | modification de `docs/01` sur demande explicite uniquement (règle d'or 10) |
| 2 | REF-01 : Investopedia ne fait pas partie de la liste du sujet (le critère « au moins un simulateur actif » est rempli) | facultatif : inscription complémentaire sur Boursematch ou HowTheMarketWorks si les professeurs l'exigent |
| 3 | Images Docker locales orphelines `floorlight/{gateway,core-api,market-engine}:dev` (constructions manuelles de la Phase 1) | suppression à confirmer par l'utilisateur |
| 4 | Date de soutenance inconnue | recaler `docs/planning.md` |

---

## 26/10/2026 — Phase 1 : socle technique et design system

### Fait

- **Plateforme complète en une commande** (`task up`) : 12 conteneurs avec healthcheck (PostgreSQL, Redis, MLflow, Mailpit, Prometheus, Grafana, gateway, core-api, market-engine, ai-service, risk-lab, web), tous en bonne santé.
- **PostgreSQL** : un schéma et un rôle par service ; cloisonnement vérifié (le rôle de market-engine ne peut ni lire ni écrire dans `core` ni dans `public`).
- **gateway** (Spring Cloud Gateway 5, WebFlux) : routes `/api/v1/market|ai|risk-lab/**` et `/api/v1/**`, préfixe conservé, `/internal` jamais routé, CORS strict, en-têtes de sécurité, correlation-id, journal d'accès, 503 clair si un service est arrêté — 25 tests.
- **core-api** (Java 21, Spring Boot 4.1, Spring Modulith) : 10 modules vides aux frontières vérifiées, règles ArchUnit, Flyway (schéma `core` + registre des événements), springdoc, Actuator/Prometheus, logs JSON ECS avec correlation-id, `GET /api/v1/health` et `/api/v1/platform/info` — 29 tests dont 8 d'intégration sur PostgreSQL 18 (Testcontainers).
- **3 services Python** (FastAPI, Python 3.14, uv) : état du service avec sonde de la base, Alembic dans le schéma du service, export OpenAPI sans démarrage, Ruff, mypy strict — 10 tests chacun ; **`libs/observability`** partagé (logs JSON, correlation-id, métriques au format Spring) — 22 tests.
- **Interface** (React 19, TypeScript strict, Vite 8, Tailwind 4) : tokens exacts de docs/02, thèmes sombre / clair / daltonien, polices auto-hébergées, cadre avec barre latérale groupée, horloge de séance, bandeau NFR-10, une route par écran (écrans futurs annoncés avec leur phase), page `/design` avec les 13 composants, écran Supervision réel, page À propos — 128 tests Vitest, Playwright (axe-core WCAG 2.2 AA sur 4 thèmes, clavier, responsive 390 → 1280 px, plateforme réelle).
- **Client TypeScript généré** par orval depuis les contrats OpenAPI (`task api:export`).
- **CI GitHub Actions** : web, 4 projets Python, 2 services Java, images Docker.
- `README.md` pas à pas (macOS, Linux, Windows), `Taskfile.yml`, ADR-004, captures dans `docs/captures/phase-1/`.

### Problèmes rencontrés et corrigés (chacun avec un test qui le reproduisait d'abord)

| Problème | Cause | Correction |
|---|---|---|
| Les rôles PostgreSQL n'étaient pas créés au premier démarrage | script d'initialisation non exécutable (« bad interpreter » avec Docker Desktop sur macOS) | script rendu exécutable ; vérifié sur une base neuve |
| Le gateway n'écrivait jamais son journal d'accès | `addKeyValue` recevait un `Supplier` au lieu d'un `String` : `ClassCastException` avalée par Reactor | variable typée ; `AccessLogWebFilterTest` |
| Base arrêtée : `/api/v1/health` de core-api répondait en 30 s, le gateway coupait en 504 | délai d'attente par défaut de HikariCP | délai de connexion de 2 s ; `DatabaseOutageIntegrationTest` |
| Service arrêté : le gateway répondait 500 | aucune traduction des erreurs de connexion | 503 « momentanément indisponible » ; `GatewayUpstreamDownTest` |
| Métriques Python étiquetées « UNKNOWN » | FastAPI 0.162 inclut les routeurs de façon paresseuse | préfixe porté par chaque `APIRouter` ; test dédié |
| Conteneur web « unhealthy » | `localhost` = IPv6 dans le conteneur, Nginx n'écoutait qu'en IPv4 | écoute IPv4 + IPv6, healthcheck sur 127.0.0.1 |
| Pages publiques trop larges sur mobile | en-tête sur une seule ligne | en-tête qui passe à la ligne ; `e2e/responsive.spec.ts` |
| MLflow utilisait 2,1 Go de mémoire | 4 processus serveur + 6 consommateurs de tâches serveur inutiles ici | 1 processus, `MLFLOW_SERVER_ENABLE_JOB_EXECUTION=false` : 352 Mo ; plateforme entière ≈ 2,2 Go |
| Jobs Python de la CI en échec | `astral-sh/setup-uv` ne publie pas d'étiquette `v10` | version complète `v10.3.2` ; CI verte (8 jobs) |

### Prochaine étape

- Phase 2 — Identité, sécurité, rôles, audit (après validation de la Phase 1).

### Problèmes ouverts

| # | Sujet | Action attendue |
|---|---|---|
| 1 | En thème clair, les couleurs sémantiques de docs/02 sont sous 4,5:1 pour du texte : variantes `--*-text` ajoutées (ADR-004 §4) | valider l'ajout de ces variantes dans `docs/02` §3 |
| 2 | REF-01 : inscription sur un simulateur actif, avec captures | à faire par l'utilisateur |
| 3 | `task seed` ne charge encore rien | comptes de démonstration en Phase 2 |
| 4 | Date de soutenance inconnue | recaler `docs/planning.md` |

---

## 26/10/2026 — Validation de la Phase 0

### Fait

- **Nom de la plateforme : Floorlight**, intégré dans `CLAUDE.md`, `PROMPTS.md` et les documents de `docs/`.
- ADR-001, ADR-002 et ADR-003 passés au statut **accepté** : Spring Boot 4.1, Python 3.14, Java 21 + Maven, D6, D7, D8 ; « banque non conventionnelle » = banque islamique (choix libre laissé par l'encadrant). Les autres questions de l'ADR-003 ont reçu un choix par défaut, à confirmer au début de la Phase 8.
- `CLAUDE.md` (§0, §1, §4, §5, §6, §9, §14) et `PROMPTS.md` alignés sur ces décisions et sur le **mode autonome** (plan court puis exécution ; arrêt en fin de phase ou sur décision irréversible / réellement ambiguë).
- `docs/01` complété (autorisation explicite) : plusieurs places de cotation (TRD-01), création d'un produit d'assurance (ACT-00), inscription sur un simulateur actif (REF-01), exigences au conditionnel déclarées obligatoires, ST-BNK-01 aligné sur l'ADR-003.
- Matrice régénérée (150 identifiants). Calendrier prévisionnel pour un développeur seul : `docs/planning.md` (fin visée le 11/06/2027).
- Copies en double supprimées du dossier parent `faculte projet/` (vérifiées identiques octet par octet avant suppression).
- Outils installés par l'utilisateur et vérifiés : Temurin 21.0.13, Task 3.54.0, uv 0.13.5 ; identité git configurée ; `gh` authentifié.

### Prochaine étape

- Phase 1 — Socle technique et design system.

### Problèmes ouverts

| # | Problème | Action attendue |
|---|---|---|
| 1 | REF-01 : inscription sur un simulateur actif, avec captures | à faire par l'utilisateur (`docs/benchmark.md` §6) |
| 2 | Date de soutenance inconnue | recaler `docs/planning.md` dès qu'elle est connue |

---

## 26/10/2026 — Phase 0 : comprendre, décider, planifier

### Fait

- Lecture complète de `CLAUDE.md`, `PROMPTS.md`, `docs/01`, `docs/02` et du PDF officiel (6 pages + 1 blanche).
- **Couverture PDF → `docs/01` : chaque phrase du PDF est couverte par au moins un identifiant.** Observations (sans modification de `docs/01`) :
  1. §3.2 « opérations virtuelles sur **différents marchés financiers** » : pas d'identifiant dédié ; couvert implicitement par TRD-01 (classes d'actifs) et TRD-02 (horaires par marché). Suggestion : préciser « plusieurs places de cotation » dans le critère de TRD-01.
  2. §3.7 « **modéliser des produits d'assurance** » : le critère d'ACT-00 ne parle que de simulation Monte Carlo et de probabilité de ruine. Suggestion : ajouter « l'utilisateur crée un produit (garanties, franchise, plafond, chargements) ».
  3. Fin du sujet « **vous inscrire** à l'un des simulateurs » : le critère de REF-01 ne couvre que `docs/benchmark.md`. Suggestion : ajouter « au moins un membre inscrit sur un simulateur actif, captures à l'appui ».
  4. Le PDF écrit « pourra / pourront » (optionnel) pour 22 identifiants (IA-PRD-01/02/04, IA-AGT-02/03, IA-SNT-02/03, ST-SCN-11, ST-BNK-03, ST-MDL-01 à 07, XAI-ST-02 à 06, ACT-03) ; `docs/01` les rend tous obligatoires. Ce n'est pas un écart, mais c'est utile pour prioriser en cas de retard.
- Outils de la machine vérifiés (macOS 27 arm64, 24 Go de RAM) :

  | Outil | État |
  |---|---|
  | git 2.54 | ✅ — identité (`user.name`, `user.email`) **non configurée** |
  | Docker 29.8.1 + Compose v5.5.1 | ✅ — seulement ~8 Go de mémoire alloués |
  | Node.js 26.10 | ✅ (LTS le 28/10/2026) |
  | Python 3.14.7 et 3.12.14 (Homebrew) | ✅ ; `python3` du système = 3.9 |
  | Maven 3.9.16 · Gradle 9.8.0 | ✅ |
  | JDK 21 | ❌ (seul OpenJDK 27 non LTS est présent, non lié au système) |
  | Task | ❌ |
  | uv | ❌ |

- Rédigés : `ADR-001-stack.md`, `ADR-002-architecture.md`, `ADR-003-banques-non-conventionnelles.md`, `architecture.md`, `modele-de-donnees.md`, `benchmark.md`, `matrice-tracabilite.md` (150 identifiants), `formules.md` (modèle de fiche), ce journal.
- Les 13 diagrammes Mermaid sont validés par le parseur officiel (Mermaid 11.17.2).
- Recherche d'antériorité des noms de plateforme (9 candidats ; « Vigie » écarté, déjà utilisé par une agence d'assurance).

### En cours

- Validation par l'équipe des 3 ADR (statut « proposé ») et du choix du nom.

### Prochaine étape

- Après validation : `git init` + premier commit de la documentation, puis **Phase 1 — Socle technique et design system** (plan présenté avant tout code).

### Problèmes ouverts

| # | Problème | Action attendue |
|---|---|---|
| 1 | Spring Boot 3 n'a plus de support open source depuis le 30/06/2026 | valider Spring Boot 4.1 (ADR-001) puis mettre à jour `CLAUDE.md` §4 |
| 2 | `PROMPTS.md` demande Python 3.12 | valider Python 3.14 (ADR-001) |
| 3 | ADR-002 : mise à jour du portefeuille dans la transaction de l'ordre ; modèle d'exécution unique dans `libs/` ; jobs sans Celery | valider D6, D7, D8 |
| 4 | Sens de « banques non conventionnelles » | poser les 9 questions de l'ADR-003 à l'encadrant |
| 5 | JDK 21, Task et uv absents ; Docker Desktop limité à 8 Go | installer (commandes dans le résumé de phase), passer Docker à 10–12 Go |
| 6 | Identité git non configurée : aucun commit possible | `git config --global user.name` / `user.email` |
| 7 | Taille de l'équipe, contraintes des professeurs, dates de soutenance et des jalons inconnues | réponses de l'équipe |
| 8 | REF-01 : personne n'est encore inscrit sur un simulateur | une inscription par membre (`docs/benchmark.md` §6) |
| 9 | Copies identiques de `CLAUDE.md`, `PROMPTS.md`, `docs/01` et `docs/02` dans le dossier parent `faculte projet/` | garder une seule source (celle du dépôt) pour éviter qu'elles divergent |
