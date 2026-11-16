# Matrice des rôles : rôle × écran × API (EXT-121)

> **État « avant »**, relevé le 15/11/2026 à partir du code, pas de mémoire, branche `feature/EXT-107-design-academie-dali` (version en ligne, fusionnée dans `main` le 16/11 : `0ea46c66`). L'état « après » est ajouté à la fin de la phase 2.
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
