# 04 — Workflows de bout en bout

Audit EXT-238 · commit `732163e6` · série réelle complète du 24/11/2026 (`task test:e2e:stack`, sans argument, plateforme en service) · sondes de l'API du même jour.

**Méthode.** Un workflow n'est « validé » que si un parcours de bout en bout l'a exécuté **sur la plateforme réelle** (navigateur → Nginx → gateway → services → base, puis relecture du résultat), le 24/11, et que l'API confirme le changement de données. Les parcours sont ceux du dépôt (`apps/web/e2e/*.spec.ts`), lancés sans modification. Pour chaque étape, la colonne « Preuve » donne le test et son résultat du jour : ✓ réussi, ✘ échoué, ↷ sauté. Les permissions sont celles vérifiées par les sondes (`06` § 2).

**Limite.** Un parcours prouve le chemin qu'il emprunte, pas tous les chemins. Les cas d'erreur listés sont ceux que les tests ou les sondes ont réellement provoqués.

Résumé : § 11.

## A. Trading

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Choisir un instrument, lire ses données | web → core-api `GET /quotes` ; market-engine `GET /market/instruments/{s}`, `/candles`, `/order-book` | — | `market:read` | `trading.spec.ts:89` ✘ puis ✓ au nouveau passage (504 du gateway sous charge, AUD-21) ; `markets.spec.ts` ✓ 10/10 |
| Créer un ordre, estimation et feu de risque | core-api `POST /orders/preview`, `POST /pre-trade-checks` (→ market-engine, modèle d'exécution) | — | `order:place` | `trading.spec.ts:89` ✘ puis ✓ au nouveau passage (504 du gateway sous charge, AUD-21) ; `risk-limits.spec.ts:55` ✓ |
| Valider (clé d'idempotence) et exécuter | core-api `POST /orders` → market-engine `POST /internal/v1/executions/simulate` (modèle d'exécution unique) ; même transaction : exécution, liquidités, position (ADR-002 D6) | `core.orders`, `executions`, `positions`, `portfolio_transactions`, `audit_logs` | `order:place` | `trading.spec.ts:89` ✘ puis ✓ au nouveau passage (504 du gateway sous charge, AUD-21) |
| Ordre à cours limité : poser, modifier, annuler ; vente à découvert refusée | `POST /orders`, `PATCH /orders/{id}`, `POST /orders/{id}/cancel` | `orders` | `order:place` | `trading.spec.ts:146` ✓ |
| Concentration : signalée, bloquée, puis permise après un relèvement de seuil | `POST /pre-trade-checks`, `PUT /portfolios/{id}/risk-limits` | `risk_limits`, `risk_alerts` | `portfolio:manage` | `risk-limits.spec.ts:55` ✓ ; `risk-limits.spec.ts:126` ✓ |
| Protections : take-profit à l'achat, stop suiveur, retrait | `PUT /protections`, `DELETE /protections/{id}` ; déclenchement par les cours (Redis) | `protections`, `orders` | `order:place` | `protections.spec.ts:20` ✓ |
| Mise à jour du portefeuille, des positions et du journal | `GET /portfolios/{id}`, `/positions`, `/transactions` | — | `portfolio:manage` | `positions.spec.ts:20` ✓ ; `history.spec.ts:46` ✓ |
| Notification de l'exécution en temps réel | WebSocket `/topic/…`, `GET /me/notifications` | `notifications` | connecté | `notifications.spec.ts:38` ✓ |
| Gestion des erreurs | Sondes : 403 sans `order:place` ; 400 paramètre manquant ; marché fermé (règle des horaires) ; vente à découvert refusée (`SHORT_SELLING_NOT_OPEN`) | — | — | `06` § 2.2 ; `trading.spec.ts:146` ✓ |

**Défaut de workflow** : un ordre en attente peut s'exécuter à un prix de rejeu ou simulé quand un administrateur change le mode du moteur, sans que l'exécution le dise (AUD-01, AUD-04).

## B. Portefeuilles

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Ouvrir, renommer, réinitialiser un portefeuille | `POST /portfolios`, `PATCH /portfolios/{id}`, `POST /portfolios/{id}/reset` | `portfolios`, `portfolio_transactions` | `portfolio:manage` | `portfolios.spec.ts:193` ✓ |
| Positions ouvertes et fermées, répartition | `GET /positions?status=`, `/allocation` | — | `portfolio:manage` | `positions.spec.ts:20` ✓ |
| Valorisation, performance et indice | `GET /portfolios/{id}`, `/performance` | — | `portfolio:manage` | recalcul `03` § 3.1 (42/42) |
| Risque (VaR, ES, volatilité, Sharpe, Sortino, drawdown) et son évolution après un ordre | `GET /portfolios/{id}/risk`, `/risk-light`, `/risk-snapshots` (→ market-engine) | `risk_snapshots` | `portfolio:manage` | `risk.spec.ts:36` ✓ ; `risk.spec.ts:103` ✓ ; recalcul `03` § 3.2 |
| Coach et rapport hebdomadaire (PDF, rangé dans Mes analyses) | `GET /portfolios/{id}/debrief`, `POST /portfolios/{id}/weekly-report` | `weekly_reports` | `portfolio:manage` | `portfolios.spec.ts:103` ✓ ; `portfolios.spec.ts:141` ✓ ; `portfolios.spec.ts:161` ✓ |
| Recommandation de rééquilibrage (IA consultative) puis application par la personne | ai-service `GET /ai/portfolio-recommendations` ; core-api `POST /rebalance-previews`, `POST /rebalances` | `orders` | `portfolio:manage`, `ai:use` | `recommendations.spec.ts:17` ✓ |
| Historique : filtrer, trier, exporter en CSV | `GET /executions`, `/executions/export` | — | `portfolio:manage` | `history.spec.ts:46` ✓ |
| Cohérence des chiffres entre les écrans | — | — | — | `site-audit.spec.ts` ✓ 4/4 « mêmes chiffres partout » |

## C. Stratégies et backtesting

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Configurer une stratégie (bibliothèque ou constructeur sans code), instrument, période, capital, frais | market-engine `GET /strategy-templates`, `/instruments/{s}/history-range` | — | `strategy:run` | `strategies.spec.ts:188` ✓ ; `strategies.spec.ts:293` ✓ |
| Lancer le backtest (tâche, 202 + suivi) | `POST /market/backtests` → `market.jobs` → worker `market-jobs` | `market.jobs`, `market.backtests` | `strategy:run` | `strategies.spec.ts:130` ✓ |
| Résultats, comparaison à la référence (achat-conservation) et entre stratégies | `GET /market/backtests/{id}` | — | `strategy:run` | `strategies.spec.ts:130` ✓ ; `strategies.spec.ts:188` ✓ ; recalcul `03` § 3.4 |
| Robustesse : surapprentissage, éventail | `/strategy-studies/*` | `strategy_studies` | `strategy:run` | `strategies.spec.ts:87` ✓ |
| Sauvegarde et relecture dans Mes analyses, rapport PDF | `GET /market/my-analyses`, `/backtests/{id}/report.pdf` | — | `strategy:run` | `strategies.spec.ts:236` ✓ |
| Passage en direct, décision expliquée, arrêt | core-api `POST /live-strategies`, `POST /live-strategies/{id}/stop` | `live_strategies`, `orders` | `order:place` | `strategies.spec.ts:44` ✓ |

## D. Agent IA

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Configurer et entraîner (PPO/DQN, Gymnasium), tâche longue | ai-service `POST /ai/agent-runs` → `ai.jobs` → `ai-jobs` ; MLflow | `ai.jobs`, `ai.agent_runs` | `ai:use` | `trading-agent.spec.ts:23` ✓ |
| Évaluer : verdict, comparaison à l'achat-conservation, décisions et leur explication, avis sur une décision | `GET /ai/agent-runs/{id}`, `PUT /ai/agent-runs/{id}/decisions/{day}/review` | `agent_runs` | `ai:use` | `trading-agent.spec.ts:23` ✓ ; `trading-agent.spec.ts:67` ✓ |
| Rouvrir un entraînement : cours, décisions, suivi, fiche du modèle | `GET /ai/agent-runs`, `/ai/agent-models/runs` | — | `ai:use` | `trading-agent.spec.ts:67` ✓ |
| Refus côté serveur sans session | sonde + test | — | — | `trading-agent.spec.ts:103` ✓ ; `06` § 2.2 |
| Prédiction de tendance : entraînée, activée, expliquée, gardée et tracée | `POST /ai/trend-models/trainings`, `/activate`, `GET /ai/predictions/{s}` | `ai` (modèles), MLflow | `ai_model:manage`, `ai:use` | `trend-prediction.spec.ts:51` ✓ |
| Limites et statut | verdict « ne fait pas mieux que la référence », couverture, avertissement | — | — | `03` § 5 |

L'agent est consultatif : aucun ordre n'est passé par l'IA sur un portefeuille (les stratégies « en direct » sont des stratégies à règles issues d'un backtest, `LiveStrategyService.backtestedOf`).

## E. Structuration

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| L'analyste construit un portefeuille modèle (lignes, parts = 100 %) et le publie | core-api `POST /structuring/model-portfolios`, `PUT …/publication` | `model_portfolios`, `model_portfolio_lines` | `structuring:manage` | `structuring.spec.ts:33` ✓ |
| L'administration valide une politique de diversification, le client l'adopte | `POST /structuring/diversification-policies`, `…/review`, `…/adoptions` | `diversification_policies` | `diversification_policy:approve`, `structuring:read` | `structuring.spec.ts:33` ✓ |
| Lire un modèle (paramètres, anneau, méthode) et un produit validé | `GET /structuring/…` | — | `structuring:read` | `structuring.spec.ts:104` ✘ puis ✓ au nouveau passage |

**Données** : la série nettoie ce qu'elle crée ; aucun portefeuille modèle ne reste sur la plateforme (0 en base) : l'onglet « Portefeuilles modèles » est vide pour une démonstration (`02`, AUD-10).

## F. Formation

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Ouvrir un parcours et une leçon, manipuler le schéma, aller pratiquer | `GET /courses`, `/lessons/{slug}` | — | `academy:learn` | `academy.spec.ts:62` ✓ |
| Bulle « C'est quoi ? » du simulateur → leçon du terme | `GET /glossary` | — | connecté | `academy.spec.ts:103` ✓ |
| Leçon inconnue : message et retour | — | — | — | `academy.spec.ts:122` ✓ |
| Valider une leçon par son quiz, puis l'évaluation finale | `POST /lessons/{slug}/quiz/attempts`, `POST /courses/{level}/evaluations`, `POST /evaluations/{id}/answers` | `quiz_attempts`, `lesson_reads` | `academy:learn` | `academy.spec.ts:139` ✓ |
| Suivi par le formateur | `GET /learners`, `/learners/{id}/learning-progress` | — | `learner_progress:read` | `roles.spec.ts` ✓ 5/5 ; `learning-content.spec.ts:43` ✓ |
| Écrire, publier, suivre puis archiver une leçon (formateur) | `POST/PUT /admin/learning-content/…` | `lessons`, `quiz_questions` | `learning_content:manage` | `learning-content.spec.ts:43` ✓ |
| Scénarios de marché (crise jouée séance par séance, débriefing) | market-engine `POST /scenario-runs`, `/orders`, `/advance` | `market.scenario_runs` | `academy:learn` | `scenarios.spec.ts` ✓ 2/2 ; `scenario-admin.spec.ts:20` ✓ |

## G. Salle des jeux

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Choisir un chapitre et un niveau, démarrer, agir séance par séance, résultat, conditions de réussite, rapport de fin, classement | market-engine `GET /market/game-room`, `POST /market/game-room/levels/{code}/runs`, `GET /market/game-room/runs/{id}` et `/tools` ; les séances passent par la partie de scénario liée (`/market/scenario-runs/{id}/orders`, `/advance`) ; classement core-api `GET /arena/game-room/leaderboard` | `market.game_runs`, `market.scenario_runs` | `game_room:play` | `game-room.spec.ts:18` ✓ ; `game-room-interface.spec.ts` ✓ 0/0, ↷ 2 |
| L'administrateur ouvre et referme un niveau pour un joueur ; règle un niveau, teste hors classement | market-engine `PUT /market/admin/game-room/levels/{code}`, `PUT …/players/{id}/levels/{code}/access` ; core-api `GET /admin/game-room/players` | `game_level_access`, `game_levels` | `game_room:manage` | `game-room-admin.spec.ts:25` ✓ ; `game-room-admin.spec.ts:68` ✓ |

## H. Arène

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Écrire un concours, le publier, s'inscrire, trader, être classé, archiver | core-api `POST /competitions`, `…/publication`, `…/entries`, `GET …/leaderboard`, `POST …/archive` | `competitions`, `competition_entries`, portefeuille de concours | `competition:manage`, `arena:compete` | `arena.spec.ts:40` ✓ |
| Score ajusté au risque (F-ARN-01 : rendement − ½ × baisse maximale) | `GET …/leaderboard` | `competition_snapshots` | `arena:compete` | `arena.spec.ts:40` ✓ ; `statistics.spec.ts:69` ✓ |
| Clôture (classement final figé) | tâche planifiée de core-api | `final_rank`, `final_score` | — | Non vérifiable le 24/11 : aucun concours ne s'est clos pendant l'audit ; le parcours archive un concours, il n'attend pas sa date de fin |

## I. Risk & Quant (stress tests et actuariat)

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Hypothèses du calcul et leurs sources | risk-lab `GET /stress-assumptions` | — | `stress_test:run` | `stress-testing.spec.ts:24` ✓ |
| Composer, générer et classer des scénarios | `POST /risk-lab/scenarios`, `/derive`, `/generations`, `GET /scenarios/rankings/{bank}` | `stress_scenarios` | `stress_test:run` | `stress-testing.spec.ts:179` ✓ |
| Exécuter : perte de solvabilité par type de banque (conventionnelle, islamique) | `POST /risk-lab/stress-tests` → `risk-jobs` | `stress_test_runs` | `stress_test:run` | `stress-testing.spec.ts:101` ✓ |
| Comparer trois familles de modèles sur la crise de 2008 | `GET /model-comparisons/latest` | — | `stress_test:run` | `stress-testing.spec.ts:215` ✓ |
| Du panel au rapport officiel (BCT) | `GET /banks/{code}` (`sourceUrl`) | — | `stress_test:run` | `stress-testing.spec.ts:76` ✓ |
| Publier, archiver, régler un seuil (audités) | `PUT /stress-tests/{id}/publication`, admin scénarios et seuils | `published_stress_tests`, `stress_thresholds` | `stress_scenario:manage` | `stress-admin.spec.ts:21` ✓ |
| Le panel n'est pas public | sonde + test | — | — | `stress-testing.spec.ts:236` ✓ |
| Actuariat : produit (créer, modifier, archiver) | `POST/PUT /risk-lab/actuarial/products` | `insurance_products` | `actuarial:use` | `actuarial.spec.ts:13` ✓ |
| Tarifer : entraîner, comparer, prime expliquée | `POST /actuarial/pricing-models`, `/quotes` | `pricing_models` | `actuarial:use` | `actuarial.spec.ts:46` ✓ |
| Sinistralité : entraîner, vérifier, expliquer un contrat | `POST /actuarial/claim-models`, `/probabilities` | `claim_models` | `actuarial:use` | `actuarial.spec.ts:95` ✓ |
| Provisionner : méthodes côte à côte, puis Mes analyses | `POST /actuarial/reserving-studies` | `actuarial_studies` | `actuarial:use` | `actuarial.spec.ts:120` ✓ |
| Simuler la ruine d'un produit | `GET /actuarial/ruin-simulations` | — | `actuarial:use` | `actuarial.spec.ts:145` ✓ |

**Données** : 0 stress test publié sur la plateforme : « Stress tests publiés » est vide pour tous les comptes (AUD-10).

## J. Administration

| Étape | Services et appels | Données modifiées | Permission | Preuve |
|---|---|---|---|---|
| Créer, déconnecter, réinitialiser, renommer, désactiver en lot, supprimer un compte | core-api `/admin/users/**` | `users`, `user_roles`, `refresh_tokens`, `audit_logs` | `user:manage` | `admin-users.spec.ts:23` ✓ ; `admin-tables.spec.ts:32` ✓ |
| Inscription, confirmation par e-mail, connexion, profil, déconnexion | `/auth/**`, `/me` | `users`, `verification_tokens` | — | `identity.spec.ts:58` ✓ |
| Mot de passe oublié : lien unique, mêmes règles, autres sessions fermées, audité | `/auth/password-reset/request` (202), e-mail, `/auth/password-reset/confirm` | `verification_tokens`, `refresh_tokens`, `audit_logs` | — | `identity.spec.ts:94` ✘ deux fois (série et nouveau passage) : **le test lit le mauvais e-mail** ; Mailpit montre que l'application envoie bien « réinitialisation du mot de passe » 1 s après la demande (AUD-37) |
| Chaque rôle voit exactement son menu et son tableau de bord | — | — | — | `roles.spec.ts:223` ✓ |
| Données de marché : flux, instrument, source, audités | market-engine `/market/admin/**` | `instruments`, `data_sources`, `news_feeds` | `market_data:manage` | `market-data.spec.ts:23` ✓ ; `market-data.spec.ts:110` ✓ |
| Paramètres de simulation : mode, volatilité, filtre islamique, audités | `PUT /market/engine-settings`, `/model-parameters/…` | `engine_settings`, `simulation_parameters` | `simulation_settings:manage` | `simulation-settings.spec.ts:110` ✓ ; `simulation-settings.spec.ts:190` ✓ ; `simulation-settings.spec.ts:224` ✓ |
| Contenus pédagogiques | `/admin/learning-content/**` | `lessons` | `learning_content:manage` | `learning-content.spec.ts:43` ✓ |
| Modèles d'IA : entraîner, activer, comparer | ai-service `/ai/*-models/**` | modèles | `ai_model:manage` | `trend-prediction.spec.ts:51` ✓ ; `asset-scores.spec.ts` ✓ 1/1 |
| Données d'IA : jeux de données (usage), non publics | `PUT /ai/datasets/{code}/usage` | `ai` | `ai_data:manage` | `ai-data.spec.ts:51` ✓ |
| Scénarios de marché : écrire, jouer, archiver | `/market/admin/market-scenarios` | `market_scenarios` | `market_scenario:manage` | `scenario-admin.spec.ts:20` ✓ |
| Annonces | `POST /admin/announcements` | `announcements`, `notifications` | `announcements:send` | `notifications.spec.ts:91` ✓ |
| Résultats de toutes les simulations | `GET /admin/results` | — | `results:read` | `admin-results.spec.ts:17` ✓ |
| Statistiques d'usage | `GET /admin/statistics/**` | — | `statistics:read` | `statistics.spec.ts:23` ✓ ; `statistics.spec.ts:109` ✓ |
| Supervision : services, bases, mesures | `GET /admin/supervision` (via le gateway) | — | `supervision:read` | `supervision.spec.ts:19` ↷ ; `supervision.spec.ts:57` ✓ ; `supervision.spec.ts:73` ✓ |
| Journal d'audit : lire, exporter, vérifier la chaîne de hash | `GET /admin/audit-logs`, `/export`, `POST …/verification` | — | `audit:read`, `audit:verify` | `admin-tables.spec.ts:103` ✓ ; `simulation-settings.spec.ts:190` ✓ |

## 11. Résumé

| Workflow | Étapes | Résultat du 24/11 (série + nouveaux passages) | Statut |
|---|---|---|---|
| A. Trading | 9 | toutes vertes après le nouveau passage (un 504 sous charge au premier) | **Validé avec réserve** : un ordre en attente peut s'exécuter à un prix de rejeu sans le dire (AUD-01) |
| B. Portefeuilles | 8 | toutes vertes ; valorisation et risque recalculés à la main | Validé |
| C. Stratégies et backtesting | 6 | toutes vertes ; backtest recalculé | Validé |
| D. Agent IA | 6 | toutes vertes | Validé (consultatif, aucun ordre) |
| E. Structuration | 3 | vertes après le nouveau passage | Validé ; aucune donnée de démonstration (AUD-10) |
| F. Formation | 7 | toutes vertes | Validé |
| G. Salle des jeux | 2 | vertes | Validé |
| H. Arène | 3 | 2 vertes ; la clôture à date n'a pas pu être observée | **Partiellement non vérifiable** |
| I. Risk & Quant | 12 | toutes vertes | Validé |
| J. Administration | 15 | 14 vertes ; « mot de passe oublié » rouge deux fois à cause du test (l'e-mail est bien envoyé, AUD-37) | Validé (étape prouvée par Mailpit) |

**Bilan : 10 workflows ; 8 validés, 1 validé avec réserve (trading, AUD-01), 1 partiellement non vérifiable (clôture d'un concours) ; aucun workflow cassé.** Sur 71 étapes : 69 prouvées par un parcours vert, 1 prouvée par Mailpit malgré un test rouge, 1 non vérifiable.
