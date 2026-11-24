# 01 — Inventaire des routes

Audit EXT-238 · commit `732163e6` · 24/11/2026. Source : le routeur réel (`apps/web/src/app/routes.tsx`),
la carte des écrans (`navigation.ts`, seule liste des accès, lue par Vitest), les anciennes adresses
(`moved-routes.ts`) et les permissions de chaque rôle lues en base (`core.role_permissions`).

Rôles autorisés : calculés à partir de la permission de l'écran et des permissions de chaque rôle ; le
serveur applique la même règle à chaque appel (sondes : `06` § 2). « État » : ce qui a été fait sur la
plateforme réelle le 24/11 (captures à 1 440, 1 024, 768 et 390 px avec le rôle indiqué ; parcours de bout
en bout : `04`).

## A. Trading Floor

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/dashboard` | Tableau de bord | Vue d'ensemble personnalisable : valeur, performance et risque, en widgets. | `aucune (connecté)` | Trader, Formateur, Analyste, Admin | barre latérale | UI-02, UI-03, UI-05, UI-08 | capturé (admin, analyste, debutant, instructeur, trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/markets` | Les marchés | Instruments par classe d'actif, cotations en direct, recherche avec Ctrl+K. | `market:read` | Trader, Formateur, Analyste, Admin | barre latérale | UI-06, OBJ-02 | capturé (trader, visiteur ; 4 largeurs) ; débordement aucun ; console propre |
| `/trade` | Terminal de trading | Ticket d'ordre et feu de risque avant chaque transaction. | `order:place` | Trader, Admin | barre latérale | TRD-01, TRD-02, RSK-01 | capturé (analyste, trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/markets/places` | Places boursières du monde | Codes MIC, fuseaux, horaires, indices principaux et sites officiels. | `market:read` | Trader, Formateur, Analyste, Admin | hors barre | EXT-24, EXT-25 | capturé (trader, visiteur ; 4 largeurs) ; débordement aucun ; console propre |
| `/markets/places/:mic` | Fiche d'une place | Horaires, jours fermés, indice principal, composants et site officiel. | `market:read` | Trader, Formateur, Analyste, Admin | hors barre | EXT-24, EXT-25 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/markets/:symbol` | Fiche actif | Graphique, analyse technique et fondamentale, actualités, sentiment, prédiction IA. | `market:read` | Trader, Formateur, Analyste, Admin | hors barre | UI-07, ANA-01, ANA-02, IA-PRD-01 | capturé (trader, visiteur ; 4 largeurs) ; débordement aucun ; console propre |

## B. My Capital

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/portfolios` | Mes portefeuilles | Positions ouvertes et fermées, performance, risque, recommandations. | `portfolio:manage` | Trader, Admin | barre latérale | UI-03, UI-04, UI-05, RSK-02 | capturé (trader, visiteur ; 4 largeurs) ; débordement aucun ; console propre |
| `/transactions` | Historique des transactions | Toutes les transactions, filtrables, triables et exportables en CSV. | `portfolio:manage` | Trader, Admin | barre latérale | TRD-05 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/portfolios/:portfolioId` | Mon portefeuille | Valeur, liquidités, gain depuis le début et journal des mouvements. | `portfolio:manage` | Trader, Admin | hors barre | UI-03, TRD-04 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |

## C. Intelligence Lab

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/strategies` | Stratégies et backtesting | Bibliothèque de stratégies, constructeur sans code, comparaison des performances. | `strategy:run` | Trader, Analyste, Admin | barre latérale | ANA-03, ANA-04, ANA-05 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/ai-agent` | Agent de trading IA | Configuration de l'agent, journal de ses décisions et explications. | `ai:use` | Trader, Analyste, Admin | barre latérale | IA-AGT-01, IA-AGT-02, IA-AGT-03, IA-AGT-04 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/my-analyses` | Mes analyses | Backtests, prédictions, décisions de l'agent, stress tests et études actuarielles. | `strategy:run ou ai:use ou stress_test:run ou actuarial:use` | Trader, Analyste, Admin | barre latérale | UI-09 | capturé (analyste, trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/structuring` | Structuration financière | Portefeuilles modèles, politiques de diversification et produits structurés simples. | `structuring:manage ou structuring:read` | Trader, Formateur, Analyste, Admin | barre latérale | EXT-145, EXT-146 | capturé (analyste, trader ; 4 largeurs) ; débordement aucun ; console propre |

## D. Formation

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/academy` | Académie Floorlight | Parcours, leçons, exercices, quiz, scénarios de marché, stratégies avancées. | `academy:learn` | Trader, Formateur, Analyste, Admin | barre latérale | FOR-00, FOR-01, FOR-02, FOR-03 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/game-room` | Salle des jeux | Vingt niveaux de crises réelles et de mondes inventés : finir en gain sans dépasser la perte annoncée. | `game_room:play` | Trader, Admin | barre latérale | EXT-37, EXT-38, EXT-39, EXT-40 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/arena` | Arène des traders | Concours, défis, classements ajustés au risque et badges. | `arena:compete ou competition:manage` | Trader, Formateur, Admin | barre latérale | FOR-06 | capturé (instructeur, trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/academy/learners` | Suivi des apprenants | Ce que chaque apprenant a lu et réussi, et sa progression (formateur). | `learner_progress:read` | Formateur, Admin | barre latérale | ADM-03, FOR-07 | capturé (instructeur ; 4 largeurs) ; débordement aucun ; console propre |
| `/academy/lessons/:slug` | Leçon | Une leçon courte, son schéma interactif et le lien pour essayer dans le simulateur. | `academy:learn` | Trader, Formateur, Analyste, Admin | hors barre | FOR-01, FOR-02, CTX-03 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/academy/evaluations/:level` | Évaluation finale | 10 questions tirées au sort sur tout un parcours, corrigées et expliquées. | `academy:learn` | Trader, Formateur, Analyste, Admin | hors barre | FOR-08 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/academy/progress` | Ma progression | Leçons validées, scores aux quiz, compétences acquises, activité. | `academy:learn` | Trader, Formateur, Analyste, Admin | hors barre | FOR-07 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/game-room/runs/:gameRunId` | Partie de niveau | Une partie de la Salle des jeux : séance par séance, puis le rapport de fin de niveau. | `game_room:play` | Trader, Admin | hors barre | EXT-39, EXT-40, EXT-41 | API et code ; non capturé |
| `/academy/scenarios` | Scénarios de marché | Krach, hausse des taux, bulle, flash crash, crise de liquidité : à jouer. | `academy:learn` | Trader, Formateur, Analyste, Admin | hors barre | FOR-05 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/academy/scenarios/runs/:runId` | Partie de scénario | Une partie : séance par séance, puis le débriefing. | `academy:learn` | Trader, Formateur, Analyste, Admin | hors barre | FOR-05 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/academy/advanced-strategies` | Stratégies avancées | Options au prix de Black-Scholes, diagrammes de gain et de perte, couverture. | `academy:learn` | Trader, Formateur, Analyste, Admin | hors barre | FOR-04 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/academy/learners/:userId` | Progression d'un élève | Parcours, scores aux quiz, compétences acquises et activité d'un élève suivi. | `learner_progress:read` | Formateur, Admin | hors barre | FOR-07 | capturé (instructeur ; 4 largeurs) ; débordement aucun ; console propre |
| `/arena/competitions/:competitionId` | Concours | Règles, dates, ma participation et classement ajusté au risque. | `arena:compete ou competition:manage` | Trader, Formateur, Admin | hors barre | FOR-06 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |

## E. Risk & Quant Lab

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/stress-testing` | Stress testing bancaire | Banques conventionnelles et islamiques, scénarios, modèles, résultats, questions XAI. | `stress_test:run` | Analyste, Admin | barre latérale | ST-00, ST-SCN-01, ST-BNK-01, ST-MDL-01 | capturé (analyste, trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/stress-testing/published` | Stress tests publiés | Les stress tests publiés par les analystes, en lecture seule. | `stress_results:read` | Trader, Formateur, Analyste, Admin | barre latérale | EXT-138 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/stress-testing/scenarios-and-thresholds` | Scénarios et seuils | Scénarios publiés pour tous et seuils des zones verte, orange, rouge. | `stress_test:run ou stress_scenario:manage` | Analyste, Admin | barre latérale | ADM-05, EXT-71 | capturé (analyste ; 4 largeurs) ; débordement aucun ; console propre |
| `/actuarial` | Tarifer une assurance | Tarification, marges, sinistralité et provisionnement des sinistres. | `actuarial:use` | Analyste, Admin | barre latérale | ACT-00, ACT-01, ACT-02, ACT-03 | capturé (analyste ; 4 largeurs) ; débordement aucun ; console propre |
| `/stress-testing/results/:runId` | Résultats du stress test | Un stress test enregistré : verdict, indicateurs, trajectoires et banques. | `stress_test:run` | Analyste, Admin | hors barre | ST-RES-01, EXT-176 | capturé (analyste ; 4 largeurs) ; débordement aucun ; console propre |

## F. Administration

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/admin/users` | Utilisateurs et rôles | Comptes collaborateurs et clients, rôles et permissions. | `user:read` | Admin | barre latérale | ADM-01, SEC-02, CTX-01 | capturé (admin, trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/market-data` | Données de marché | Instruments, sources de données, flux d'actualités. | `market_data:manage` | Admin | barre latérale | ADM-02 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/learning-content` | Contenus pédagogiques | Parcours, leçons, quiz et exercices. | `learning_content:manage` | Formateur, Admin | barre latérale | ADM-03 | capturé (admin, instructeur ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/ai-data` | Données des modèles d'IA | Jeux de données d'entraînement : source, licence, version. | `ai_data:manage` | Admin | barre latérale | ADM-04 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/ai-models` | Modèles d'IA | Versions, métriques, activation et ré-entraînement des modèles. | `ai_model:manage` | Admin | barre latérale | ADM-07 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/market-scenarios` | Scénarios de marché | Krach, hausse des taux, bulle, flash crash, crise de liquidité. | `market_scenario:manage` | Formateur, Admin | barre latérale | ADM-10 | capturé (admin, instructeur ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/simulation-settings` | Paramètres de simulation | Mode du moteur de marché, volatilités, dérives, sauts, vitesse du rejeu. | `simulation_settings:manage` | Admin | barre latérale | ADM-06 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/players` | Suivi des joueurs | Leçons lues, niveaux joués, score et temps passé de chaque joueur ; réglages des niveaux de la Salle des jeux. | `game_room:manage` | Admin | barre latérale | EXT-48, EXT-49 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/announcements` | Annonces de la plateforme | Une annonce à tous les comptes ou à un rôle ; l'historique des envois. | `announcements:send` | Admin | barre latérale | EXT-55 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/results` | Résultats des simulations | Résultats de toutes les simulations et analyses de la plateforme. | `results:read` | Admin | barre latérale | ADM-08 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/statistics` | Usage de la plateforme | Utilisateurs actifs, ordres, concours, usage des modules. | `statistics:read` | Admin | barre latérale | ADM-09, ADM-11 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/supervision` | Les services répondent-ils ? | État de chaque service et de sa base de données, vérifié via le gateway. | `supervision:read` | Admin | barre latérale | ADM-12, NFR-05 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/audit-log` | Journal d'audit | Opérations importantes, chaînées par hash, avec vérification d'intégrité. | `audit:read` | Admin | barre latérale | SEC-07, EXT-07 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/role-preview` | Aperçu par rôle | Le menu et le tableau de bord de chaque rôle, en lecture seule ; chaque ouverture est inscrite au journal d'audit. | `user:read` | Admin | hors barre | EXT-127 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/learning-content/new-lesson` | Nouvelle leçon | Écrire une leçon, en brouillon. | `learning_content:manage` | Formateur, Admin | hors barre | ADM-03 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |
| `/admin/learning-content/lessons/:slug` | Leçon | Le contenu d'une leçon, son quiz et ses exercices ; la publier ou l'archiver. | `learning_content:manage` | Formateur, Admin | hors barre | ADM-03 | capturé (admin ; 4 largeurs) ; débordement aucun ; console propre |

## G. Compte et assistance

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/notifications` | Toutes les notifications | Ordres, alertes, calculs, concours, sécurité et annonces ; filtres par type. | `aucune (connecté)` | Trader, Formateur, Analyste, Admin | hors barre | EXT-53, EXT-54 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/dali` | Assistant Dali | Poser ses questions au site sur toute la largeur, et voir ce que Dali sait faire. | `aucune (connecté)` | Trader, Formateur, Analyste, Admin | hors barre | EXT-151 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |
| `/profile` | Mon profil | Photo, résultats, mot de passe, double authentification, sessions, devise et données. | `aucune (connecté)` | Trader, Formateur, Analyste, Admin | hors barre | EXT-08, EXT-102, NFR-04, SEC-01 | capturé (trader ; 4 largeurs) ; débordement aucun ; console propre |

## H. Authentification

| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |
|---|---|---|---|---|---|---|---|
| `/login` | Se connecter | Connexion sécurisée, avec double authentification (2FA) optionnelle. | `aucune (visiteur)` | Visiteur | authentification | SEC-01 | capturé (visiteur ; 4 largeurs) ; débordement aucun ; console propre |
| `/register` | Créer un compte | Inscription avec vérification de l'adresse e-mail. | `aucune (visiteur)` | Visiteur | authentification | SEC-01, CTX-01 | capturé (visiteur ; 4 largeurs) ; débordement aucun ; console propre |

## I. Pages publiques, liens reçus par e-mail, redirection et page introuvable

| Route | Rôle de la page | Accès | État de l'audit |
|---|---|---|---|
| `/` | Accueil (public, clair) | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/discover` | Découvrir Floorlight | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/discover/trading-floor` | La salle de marché en public | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/about` | À propos | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/sources` | Sources et méthodologie | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/learn` | Apprendre (parcours publics) | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/learn/lecon-exemple` | Leçon d'exemple | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/design` | Vitrine du système de design (développeurs) | visiteur | code ; vitrine pour développeurs, hors périmètre fonctionnel |
| `/markets (visiteur)` | Marchés en vue publique (PublicMarketsPage) | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/markets/:symbol (visiteur)` | Fiche publique d'un instrument | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/markets/places (visiteur)` | Places boursières en public | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/markets/places/:mic (visiteur)` | Fiche publique d'une place | visiteur | code et parcours publics (`home`, `discover`, `public-links`, `screens` : `09`) |
| `/verify-email` | Confirmer son adresse (lien reçu) | visiteur | code et parcours (`identity.spec.ts`, `social-login.spec.ts`) ; non capturé (lien à usage unique) |
| `/forgot-password` | Mot de passe oublié | visiteur | capturé (4 largeurs) ; débordement aucun ; console propre |
| `/reset-password` | Nouveau mot de passe (lien reçu) | visiteur | code et parcours (`identity.spec.ts`, `social-login.spec.ts`) ; non capturé (lien à usage unique) |
| `/accept-invitation` | Activer un compte créé par l'administrateur | visiteur | code et parcours (`identity.spec.ts`, `social-login.spec.ts`) ; non capturé (lien à usage unique) |
| `/auth/social` | Retour d'un fournisseur d'identité (OIDC) | visiteur | code et parcours (`identity.spec.ts`, `social-login.spec.ts`) ; non capturé (lien à usage unique) |
| `/link-account` | Lier un compte à un fournisseur | visiteur | code et parcours (`identity.spec.ts`, `social-login.spec.ts`) ; non capturé (lien à usage unique) |
| `/confirm-email-change` | Confirmer un changement d'adresse | visiteur | code et parcours (`identity.spec.ts`, `social-login.spec.ts`) ; non capturé (lien à usage unique) |
| `/admin/stress-scenarios` | Ancienne adresse → /stress-testing/scenarios-and-thresholds (redirection) | selon la cible | capturé (4 largeurs) ; débordement aucun ; console propre ; aboutit à `/stress-testing/scenarios-and-thresholds` |
| `*` | Page introuvable (NotFoundPage) | tous | capturé (4 largeurs) ; débordement aucun ; console propre |

**Total : 73 routes inventoriées** (52 écrans déclarés dans `navigation.ts`, dont 2 d'authentification, plus 21 routes publiques, techniques ou de redirection). Aucune route du routeur n'affiche l'écran provisoire `PlannedScreen` : les 50 écrans de l'application sont construits.
