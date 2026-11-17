# Matrice des rôles : rôle × écran × API (EXT-121)

> **État « avant »** (sections ci-dessous), relevé le 15/11/2026 à partir du code, pas de mémoire, branche `feature/EXT-107-design-academie-dali` (version en ligne, fusionnée dans `main` le 16/11 : `0ea46c66`). L'état « après » est à la fin, section « Après (16/11/2026) ».
> Annexe : [`matrice-roles-endpoints.md`](matrice-roles-endpoints.md), chaque endpoint × chaque rôle (393 routes).

## Comment cette matrice est faite

| Couche | Source lue | Comment |
|---|---|---|
| Permissions des rôles | table `core.role_permissions` (base en service, lecture seule) | requête SQL |
| Menu et routes | `apps/web/src/app/navigation.ts`, `routes.tsx`, `RequirePermission` | test Vitest temporaire qui appelle `visibleNavigation` avec les permissions de chaque rôle |
| Tableau de bord | `features/dashboard/components/DashboardPage.tsx`, `utils/dashboard-layout.ts` | lecture du code |
| core-api | chaque `*Controller.java` : chemin et `@PreAuthorize` | analyse du source (188 routes, dont 5 `/internal`) |
| market-engine, ai-service, risk-lab | les applications FastAPI elles-mêmes (`create_app()`), dépendances `require_permission` | introspection des routes réelles (118 + 42 + 50 routes `/api`) |
| WebSocket | `StompAuthorizationInterceptor`, `StompDestinationPolicy` | lecture du code |
| Dali | `DaliAssistant` (`readableOf`, `closedScreensOf`), corpus (`audience`) | lecture du code |

La gateway ne fait que vérifier le jeton et router : `/internal/**` n'est jamais exposé (ADR-002 D2). Chaque service vérifie la permission lui-même.

## Les permissions de chaque rôle (27 permissions)

| Rôle | Permissions |
|---|---|
| VISITEUR | aucune (pas de jeton) |
| TRADER | `academy:learn`, `ai:use`, `arena:compete`, `market:read`, `order:place`, `portfolio:manage`, `strategy:run` |
| INSTRUCTOR | `academy:learn`, `arena:compete`, `competition:manage`, `learner_progress:read`, `learning_content:manage`, `market:read`, `market_scenario:manage` |
| ANALYST | `academy:learn`, `actuarial:use`, `ai:use`, `arena:compete`, `market:read`, `strategy:run`, `stress_test:run` |
| ADMIN | les 27 |

## VISITEUR

- **(a) Menu :** barre publique (Accueil, Découvrir, Marchés publics, Apprendre, À propos, Sources, Connexion, Inscription).
- **(b) Routes :** pages publiques et d'authentification ; toute adresse de l'application renvoie à la connexion avec `redirection=`.
- **(c) API :** seulement `/public/**`, la santé et l'authentification ; tout le reste répond 401.
- **(d) Tableau de bord :** aucun.
- **(e) Écarts :** aucun.

## TRADER (apprenant)

- **(a) Menu (11) :** Salle › Tableau de bord, Marchés, Trader · Mon argent virtuel › Portefeuilles, Historique · Laboratoire › Stratégies, Agent IA, Mes analyses · Apprendre › Académie, Salle des jeux, Arène. Plus Notifications et Profil.
- **(b) Routes :** celles du menu, plus fiches d'instrument et de place, leçons, évaluations, progression, parties, scénarios, stratégies avancées, concours.
- **(c) API :** 249 routes sur 393 (core-api 132, market-engine 83, ai-service 29, risk-lab 5 : santé, accès, ses propres calculs).
- **(d) Tableau de bord :** portefeuille (gain ou perte, valeur, courbe), indicateurs, derniers ordres, positions, marchés, « Mes widgets ». Pas de progression d'Académie, de score de Salle des jeux ni de rang dans l'Arène.
- **(e) Écarts :**
  - **MANQUANT :** tableau de bord sans Académie, Salle des jeux ni Arène, sans actions rapides (phase 3).
  - Rien en trop.

## INSTRUCTOR (formateur)

- **(a) Menu (9) :** Tableau de bord, Marchés, **Mes analyses**, Académie, **Salle des jeux**, **Arène**, Suivi des apprenants, Contenus pédagogiques, Scénarios de marché.
- **(b) Routes :** celles du menu, plus progression d'un élève, édition des leçons.
- **(c) API :** 192 routes (core-api 112, market-engine 70, ai-service 5, risk-lab 5).
- **(d) Tableau de bord :** résumé de la séance de marché et « Mes widgets ». Rien du formateur.
- **(e) Écarts :**
  - **EN TROP — « Mes analyses » :** visible sans aucune permission d'analyse ; la page est vide pour lui.
  - **EN TROP — Salle des jeux :** il peut jouer, car le jeu demande `academy:learn`, comme l'Académie.
  - **EN TROP — défis et badges personnels :** `arena:compete` (`/me/challenges`, `/arena/guide`). Il gère les concours (`competition:manage`), il ne concourt pas.
  - **MANQUANT :** tableau de bord du formateur (phase 3).
  - Vérifié, pas d'écart : aucun widget de portefeuille ne peut lui arriver. Chaque widget porte sa permission ; `DashboardService` filtre à la lecture et refuse à l'enregistrement.

## ANALYST (analyste de risque)

- **(a) Menu (10) :** Tableau de bord, Marchés, Stratégies, Agent IA, Mes analyses, Académie, **Salle des jeux**, **Arène**, Stress testing, Actuariat.
- **(b) Routes :** celles du menu, plus fiches, leçons, évaluations, parties.
- **(c) API :** 246 routes (core-api 91, market-engine 83, ai-service 29, risk-lab 43).
- **(d) Tableau de bord :** résumé de la séance et « Mes widgets ». Rien de l'analyste.
- **(e) Écarts :**
  - **EN TROP — Salle des jeux et Arène :** `academy:learn` et `arena:compete` ; la matrice cible ne les lui donne pas.
  - **MANQUANT — Scénarios et seuils en lecture (confirmé) :**
    - l'écran `/stress-testing/scenarios-and-thresholds` et ses deux lectures (`GET /risk-lab/admin/stress-scenarios`, `GET /risk-lab/admin/stress-thresholds`) demandent `stress_scenario:manage` (écriture) ;
    - l'analyste lit les scénarios dans le Stress testing, mais jamais les seuils des zones qui font ses verdicts.
  - **MANQUANT :** tableau de bord de l'analyste (phase 3).

## ADMIN

- **(a) Menu :** les 28 entrées des six groupes, dont les 13 de l'Administration.
- **(c) API :** les 393 routes.
- **(d) Tableau de bord :** « Pilotage de la plateforme » (lectures d'administration), puis la vue portefeuille, car il a `portfolio:manage`.
- **(e) Écarts :**
  - **MANQUANT :** utilisateurs par rôle, nouveaux inscrits, dernières entrées d'audit, quotas de Dali, accès aux tableaux de bord des autres rôles (phase 3).
  - Garde-fous vérifiés dans le code, pas d'écart :
    - un administrateur ne peut ni se retirer le rôle (`CANNOT_REMOVE_OWN_ADMIN_ROLE`) ni se désactiver (`CANNOT_DISABLE_SELF`) ;
    - le dernier administrateur actif ne peut perdre ni son rôle ni son accès (`LAST_ADMIN`) ;
    - chaque changement est audité (`ROLES_CHANGED`, `USER_STATUS_CHANGED`).

## Écarts communs

| # | Écart | Nature | Où |
|---|---|---|---|
| G1 | La page de garde dit « Accès réservé » et cite le code technique de la permission (« stress_test:run ») | à améliorer | `RequirePermission.tsx` |
| G2 | Un écran du menu ne peut demander qu'une permission : l'Arène ne peut pas s'ouvrir à `competition:manage` sans `arena:compete`, alors que l'API le permet déjà | à corriger | `navigation.ts` |
| G3 | Dali nomme un écran fermé (« réservé à un autre rôle ») sans lien : à garder, mais à tester (aucun lien, aucune action vers un écran fermé) | à prouver | `DaliAssistant` |

## Déjà correct (vérifié)

- **WebSocket :**
  - `/topic/quotes/<SYMBOLE>` et `/topic/market-status` demandent `market:read` ;
  - `/user/queue/*` est propre à chaque compte (`convertAndSendToUser`) ;
  - le jeton est vérifié à l'abonnement.
- **Notifications, alertes de prix, vues enregistrées, sessions, profil :** routes `/me/**`, filtrées par le titulaire du jeton.
- **Calculs longs** (`/jobs/{jobId}`) des trois services Python : lus par titulaire (`job_of(user_id, job_id)`), donc aucun IDOR.
- **Portefeuilles :** les 26 routes `portfolio:manage` lisent le portefeuille du titulaire. Un test IDOR sera écrit en phase 5 pour le prouver sur chaque route qui prend un identifiant.
- **Dali :** il ne lit que les passages ouverts par les permissions (`readableOf`) ; les données du compte sont celles du seul appelant ; un écran fermé n'est nommé que par son titre.
- **Source unique pour le menu et les routes :** `navigation.ts` sert à la barre latérale (`visibleNavigation`), à la barre du bas (`primaryDestinations`) et au routeur (`RequirePermission`). Le tableau de bord teste ses permissions à part (`hasPermission(...)`) : à ramener à la même source (phase 2).

## Après (16/11/2026)

> Décisions : [ADR-086](../decisions/ADR-086-roles-ni-plus-ni-moins.md) (source unique, `game_room:play`, lecture des seuils) et [ADR-087](../decisions/ADR-087-tableaux-de-bord-par-role.md) (un tableau de bord par rôle). Annexe « après » : [`matrice-roles-endpoints-apres.md`](matrice-roles-endpoints-apres.md), produite par les tests.

### Les permissions de chaque rôle (28 permissions, migration V90)

| Rôle | Ajouté | Retiré |
|---|---|---|
| TRADER | `game_room:play` | — |
| INSTRUCTOR | — | `arena:compete` |
| ANALYST | — | `arena:compete` |
| ADMIN | `game_room:play` | — |

Lecture partagée côté serveur (risk-lab) : les scénarios et les seuils de stress se lisent avec `stress_test:run` **ou** `stress_scenario:manage` ; l'écriture demande toujours `stress_scenario:manage`.

### Menu, tableau de bord, écarts corrigés

| Rôle | Menu (exact, vérifié par Vitest et Playwright) | Tableau de bord | Écarts de l'audit |
|---|---|---|---|
| VISITEUR | barre publique | aucun ; toute adresse de l'application renvoie à la connexion | aucun |
| TRADER | Tableau de bord, Marchés, Trader, Portefeuilles, Historique, Stratégies, Agent IA, Mes analyses, Académie, Salle des jeux, Arène (11) | « Où en suis-je ? » (Académie, Salle des jeux, rang Arène), puis le portefeuille ; Passer un ordre, Continuer la leçon, Rejoindre le concours | MANQUANT corrigé |
| INSTRUCTOR | Tableau de bord, Marchés, Académie, Arène, Suivi des apprenants, Contenus pédagogiques, Scénarios de marché (7) | classe active, en difficulté, concours ; progression par parcours ; qui aider ; concours ouverts ; dernières leçons | EN TROP retirés : Mes analyses, jouer la Salle des jeux, défis personnels ; MANQUANT corrigé |
| ANALYST | Tableau de bord, Marchés, Stratégies, Agent IA, Mes analyses, Académie, Stress testing, Scénarios et seuils, Actuariat (9) | dernier stress test (feu), banques fragiles et sous le seuil de la BCT, dernier calcul actuariel | EN TROP retirés : Salle des jeux, Arène ; MANQUANT corrigé : seuils en lecture, tableau de bord |
| ADMIN | les 28 entrées | pilotage, comptes par rôle, audit, Dali, aperçu par rôle (lecture seule, audité) | MANQUANT corrigé |

### Écarts communs

| # | Écart | Correction |
|---|---|---|
| G1 | Code technique de la permission sur la page de garde | « Accès non autorisé », phrase simple, « Retour à mon tableau de bord » |
| G2 | Un écran ne pouvait demander qu'une permission | `Access` : une permission ou une liste dont l'une suffit ; `canOpen` pour les liens, la visite guidée et Dali |
| G3 | Dali et les écrans fermés | aucun passage ne propose un lien plus large que son écran ; jeu d'évaluation des rôles à 100 % (58,3 % avant) |

### Preuves

| Exigence | Test |
|---|---|
| Chaque route × chaque rôle, visiteur | `EndpointRoleMatrixIntegrationTest` (core-api, 165 routes), `test_role_matrix.py` (3 services, 185 routes) |
| IDOR | `OwnershipIdorIntegrationTest` (19 routes `{portfolioId}`), `anotherUsersOrderDoesNotExistForMe`, jobs des services Python lus par titulaire |
| Garde-fous administrateur | `UserAdministrationIntegrationTest` (`CANNOT_REMOVE_OWN_ADMIN_ROLE`, `CANNOT_DISABLE_SELF`, `LAST_ADMIN`), `AdminUserLifecycleIntegrationTest` (audit) |
| Menu exact, gardes | `navigation-roles.test.ts`, `access-control.test.tsx`, `e2e/roles.spec.ts` (plateforme réelle) |
| Tableaux de bord | `RoleDashboards.test.tsx`, `ClassroomOverviewIntegrationTest`, `AdminDashboardReadingsIntegrationTest` |
| Dali | `evaluation-roles.json`, `test_dali_corpus.py` |

## Après (17/11/2026) : les stress tests publiés (EXT-138, ADR-089)

| Rôle | Ajouté (V91) | Ce que cela ouvre |
|---|---|---|
| TRADER | `stress_results:read` | Risk Lab › Stress tests publiés (lecture seule), le guide du stress testing, les résultats officiels de l'EBA et de la Fed |
| INSTRUCTOR | `stress_results:read` | idem, pour s'en servir en classe |
| ANALYST | `stress_results:read` | idem ; il publie ses propres tests (`stress_test:run`) |
| ADMIN | `stress_results:read` | idem |

- **Menus :** chaque rôle gagne « Stress tests publiés » (groupe Risk Lab) ; l'apprenant et le formateur n'ont toujours ni « Stress testing » ni « Actuariat ».
- **API risk-lab** (`require_any_permission("stress_results:read", "stress_test:run")`) : `GET /published-stress-tests`, `GET /published-stress-tests/{runId}`, son rapport PDF, `GET /supervisory-results`, `GET /stress-guide`.
- **Publier, retirer :** `PUT` et `DELETE /stress-tests/{runId}/publication`, `stress_test:run`, **auteur seulement** ; un test d'un autre compte répond 404 (aucune fuite d'existence).
- **Preuves :** `RoleBoundariesIntegrationTest.everyRoleReadsPublishedStressTestsButOnlyTheAnalystRunsThem`, `test_publication_integration.py` (8 tests : lecture seule, IDOR, audit, refus sans permission), `navigation-roles.test.ts`, `access-control.test.tsx`, `e2e/roles.spec.ts` (menus exacts).

## Après (17/11/2026) : la structuration (EXT-145, EXT-146, ADR-090)

| Rôle | Ajouté (V93) | Ce que cela ouvre |
|---|---|---|
| TRADER | `structuring:read` | Laboratoire › Structuration : modèles publiés (lecture), politiques validées ; adopter une politique pour **son** portefeuille (avec `portfolio:manage`) |
| INSTRUCTOR | `structuring:read` | idem en lecture ; il n'a pas de portefeuille, donc pas d'adoption |
| ANALYST | `structuring:manage`, `structuring:read` | construire, comparer et publier des modèles ; proposer des politiques ; valoriser un capital garanti ou un reverse convertible |
| ADMIN | `structuring:manage`, `structuring:read`, `diversification_policy:approve` | tout ce qui précède, plus valider ou refuser une politique |

- **Menus :** chaque rôle gagne « Structuration » (groupe Laboratoire) ; l'onglet « Produits structurés » n'apparaît qu'avec `structuring:manage`.
- **API core-api** (`/api/v1/structuring`) : `GET /model-portfolios` et `GET /model-portfolios/{id}/risk` (lire ou construire) ; `POST /model-portfolios`, `PUT` et `DELETE /model-portfolios/{id}/publication` (construire, **auteur seulement**, 404 pour un autre) ; `GET /diversification-policies` ; `POST /diversification-policies` (construire) ; `POST /diversification-policies/{id}/review` (valider) ; `POST /diversification-policies/{id}/adoptions` (lire **et** `portfolio:manage`, portefeuille à soi).
- **API market-engine :** `POST /structured-products/valuations`, `structuring:manage`.
- **Jamais d'ordre :** adopter remplace les limites du portefeuille ; aucun ordre n'est créé (vérifié par le test d'intégration).
- **Preuves :** `RoleBoundariesIntegrationTest.theAnalystStructuresTheAdministrationValidatesAndEveryoneReads`, `StructuringApiIntegrationTest` (6 tests : publication, IDOR, règles, cible inconnue refusée, 403 par rôle, adoption auditée sans ordre), `StructuringPage.test.tsx`, `navigation-roles.test.ts`, `e2e/roles.spec.ts`, `e2e/structuring.spec.ts`.
