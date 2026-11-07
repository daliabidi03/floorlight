# Audit de conformité au sujet original

Chaque phrase de `docs/00-cahier-des-charges-original.pdf`, relue dans l'ordre, avec ce qui la réalise. Le détail complet de chaque exigence est dans [la matrice de traçabilité](matrice-tracabilite.md). Cet audit relie le sujet aux preuves : ce sont les tests cités qui prouvent, et ils ont tourné sur la plateforme réelle (journal de bord).

Un contrôle automatique (`infra/ci/test_traceability.py`) refuse toute citation d'un test qui n'existe pas. Il a trouvé 3 citations périmées sur 944, corrigées.

## 1. Introduction

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Simulateur à l'intention des collaborateurs et des clients d'un expert financier | CTX-01 | Admin › Utilisateurs & rôles · `POST /api/v1/admin/users` (invitation) · `POST /api/v1/auth/register` | `UserAccountTest` · `UserAdministrationIntegrationTest` |
| Nouveaux traders ou professionnels | CTX-02 | toute l'interface (guidée), raccourcis clavier (`Ctrl+K`) | `navigation.spec.ts` · `glossary.test.ts` |
| Comprendre et pratiquer les opérations et les mécanismes | CTX-03 | Académie ↔ bulles « C'est quoi ? » | `InfoBubble.test.tsx` · `academy.spec.ts` |
| Environnement interactif : simuler, analyser, gérer, évaluer les risques | CTX-04 | Trader, Portefeuilles, Stratégies, Marchés | `identity.spec.ts` · `portfolios.spec.ts` |
| Une composante d'intelligence artificielle | CTX-05 | Agent IA, Fiches d'actifs, Stress testing, Actuariat | `trading-agent.spec.ts` · `stress-testing.spec.ts` |

## 2. Objectifs

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Expérience interactive et pédagogique | OBJ-01, FOR-01 | Académie (`/academy`) | `LessonRulesTest` · `AcademyContentFilesTest` |
| S'exercer sur actions, obligations, matières premières et devises | OBJ-02, TRD-01 | Marchés · Trader (OrderTicket) | `test_catalogue_api.py` · `test_trading_session.py` |
| Informations en temps réel : cotations, graphiques, actualités | OBJ-03, UI-06, UI-07 | Marchés (cartes « Actualités financières » et « Indicateurs macroéconomiques ») · Fiche actif (carte « Actualités ») | `test_catalogue_api.py` · `markets.spec.ts` |
| Construire et gérer un portefeuille virtuel | OBJ-04, TRD-04 | Portefeuilles | `PortfolioApiIntegrationTest` · `PortfolioTest` |
| Outils d'analyse technique et fondamentale | OBJ-05, ANA-01, ANA-02 | Fiche actif (graphique) · `GET /api/v1/market/instruments/{symbol}/indicators` | `test_indicators.py` · `test_indicator_specs.py` |
| Évaluer et gérer les risques avant et après les transactions | OBJ-06, RSK-01, RSK-04 | Trader (carte « Feu de risque ») · `POST /api/v1/pre-trade-checks` · `POST /internal/v1/risk/compare` | `LimitLevelsTest` · `PreTradeEvaluationTest` |
| IA pour analyses, prédictions et recommandations | OBJ-07, IA-PRD-01, IA-PRD-02 | Fiche actif › Tendance prévue par l'IA · `GET /api/v1/ai/predictions/{symbol}` | `test_trend_features.py` · `test_walk_forward_and_metrics.py` |
| Module d'AI Stress Testing | OBJ-08, ST-00 | Stress testing bancaire (`/stress-testing`) | `test_stress_chain.py` · `test_stress_outcome.py` |
| Stress testing des banques conventionnelles et non conventionnelles | OBJ-09, ST-BNK-01 | Stress testing (`/stress-testing`) · `GET /api/v1/risk-lab/banks` · `GET /api/v1/risk-lab/banks/{code}` | `test_bank_panel.py` · `test_banks_api.py` |
| Explainable AI | OBJ-10, XAI-00 | ExplainCard (tous les écrans IA) | `ExplainCard.test.tsx` · `TrendPredictionCard.test.tsx` |

## 3.1 Interface utilisateur

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Interface conviviale et intuitive | UI-01 | tous · page /design | `SourceHint.test.tsx` · `public-links.spec.ts` |
| Tableau de bord personnalisé | UI-02 | Tableau de bord (`/dashboard`) · `GET` / `PUT` / `DELETE /api/v1/me/dashboard` | `DashboardDefaultsTest` · `DashboardApiIntegrationTest` |
| Suivi du portefeuille virtuel | UI-03 | Portefeuilles (`/portfolios`, `/portfolios/:id`) · Tableau de bord | `PositionsApiIntegrationTest` · `PortfolioPage.test.tsx` |
| Positions ouvertes et fermées | UI-04 | Portefeuilles › Positions | `PositionsApiIntegrationTest` · `PortfolioPage.test.tsx` |
| Performances du portefeuille | UI-05 | Portefeuille : carte « Performance » (courbe face à l'indice, rendements 1 jour à depuis le début, P&L réalisé et latent) | `JournalReplayTest` · `PerformanceApiIntegrationTest` |
| Informations économiques et financières en temps réel | UI-06 | Marchés (cartes « Actualités financières » et « Indicateurs macroéconomiques ») · Fiche actif (carte « Actualités ») | `test_catalogue_api.py` · `markets.spec.ts` |
| Visualisation graphique des données financières | UI-07 | Fiche actif (PriceChart) · `GET /api/v1/market/instruments/{symbol}/candles` | `InstrumentChartCard.test.tsx` · `chart-data.test.ts` |
| Indicateurs de performance et de risque | UI-08 | Portefeuilles › Risque et performance, Risque de chaque position · Tableau de bord (widget, tranche C7) | `RiskCard.test.tsx` · `risk.test.ts` |
| Espace des résultats des simulations et analyses IA | UI-09 | Mes analyses (`/my-analyses`) | `MyAnalysesPage.test.tsx` · `actuarial.spec.ts` |

## 3.2 Trading et investissement

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Ordres d'achat et de vente sur une variété d'actifs | TRD-01 | Marchés · Trader (OrderTicket) | `test_catalogue_api.py` · `test_trading_session.py` |
| Simulation de l'exécution | TRD-02 | Trader · Admin › Paramètres de simulation (coûts d'exécution) | `test_costs.py` · `test_execution.py` |
| Suivi des positions et des transactions | TRD-03 | Portefeuilles · Trader | `TradePage.test.tsx` |
| Gestion d'un portefeuille virtuel | TRD-04 | Portefeuilles | `PortfolioApiIntegrationTest` · `PortfolioTest` |
| Historique des transactions | TRD-05 | Historique des transactions (`/transactions`) | `ExecutionHistoryIntegrationTest` · `history-view.test.ts` |
| Évaluation du risque avant chaque transaction | RSK-01 | Trader (carte « Feu de risque ») · `POST /api/v1/pre-trade-checks` · `POST /internal/v1/risk/compare` | `LimitLevelsTest` · `PreTradeEvaluationTest` |
| Indicateurs de risque d'une position ou d'un portefeuille | RSK-02 | Portefeuilles › Risque · `GET /api/v1/portfolios/{id}/risk` · `POST /internal/v1/risk/report` | `test_risk_metrics.py` · `test_value_at_risk.py` |
| Stop-loss, take-profit, exposition, diversification | RSK-03 | Trader (ticket d'ordre) · Portefeuilles › Positions | `ProtectionTest` · `ProtectionsIntegrationTest` |
| Analyse technique et fondamentale | ANA-01, ANA-02 | Fiche actif (graphique) · `GET /api/v1/market/instruments/{symbol}/indicators` | `test_indicators.py` · `test_indicator_specs.py` |
| Données historiques et backtesting | ANA-03 | Fiche actif (graphique) · Stratégies & backtesting | `test_synthetic_history.py` · `test_candles_integration.py` |
| Tester différentes stratégies | ANA-04 | Stratégies & backtesting › Construire une stratégie · `GET /api/v1/market/strategy-templates` | `test_library.py` · `test_rules.py` |
| Comparer plusieurs stratégies | ANA-05 | Stratégies & backtesting › Comparaison · `GET /api/v1/market/backtests/{backtestId}` | `LineChart.test.tsx` · `StrategiesPage.test.tsx` |

## 3.3 Formation et apprentissage

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Outil pédagogique | FOR-00 | Académie (`/academy`) | `AcademyContentFilesTest` · `AcademyIntegrationTest` |
| Modules de formation interactifs | FOR-01 | Académie (`/academy`), Leçon (`/academy/lessons/:slug`) · `GET /api/v1/courses` · `GET /api/v1/lessons/{slug}` | `LessonRulesTest` · `AcademyContentFilesTest` |
| Explications sur les types d'actifs | FOR-02 | Académie › Fiches des classes d'actifs | `LessonRulesTest` · `AcademyPage.test.tsx` |
| Exercices pratiques | FOR-03 | Leçon › Exercices pratiques · `GET /api/v1/lessons/{slug}/exercises` · `POST /api/v1/exercises/{code}/checks` | `ExerciseGraderTest` · `ExerciseContentFilesTest` |
| Simulateurs de stratégies avancées | FOR-04 | Académie › Stratégies avancées (`/academy/advanced-strategies`, onglets Options, Couverture, Trading de paires) | `test_black_scholes.py` · `test_strategies.py` |
| Scénarios de marché | FOR-05 | Académie › Scénarios de marché (`/academy/scenarios`, `/academy/scenarios/runs/{runId}`) · `GET /api/v1/market/scenarios` | `test_scenarios.py` · `test_scenarios_integration.py` |
| Concours et défis | FOR-06 | Arène (`/arena`, onglets Concours et Défis et badges ; `/arena/competitions/{competitionId}`) | `StandingTest` · `CompetitionDraftTest` |
| Suivi de la progression | FOR-07 | Académie (barres par parcours, état de chaque leçon), Ma progression (`/academy/progress`) | `QuizRulesTest` · `AcademyPage.test.tsx` |
| Évaluations et quiz | FOR-08 | Leçon › Quiz de la leçon · Évaluation finale (`/academy/evaluations/:niveau`) · `GET /api/v1/lessons/{slug}/quiz` | `QuizRulesTest` · `AcademyContentFilesTest` |

## 3.4 Intelligence artificielle

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Prédiction des tendances | IA-PRD-01 | Fiche actif › Tendance prévue par l'IA · `GET /api/v1/ai/predictions/{symbol}` | `test_trend_features.py` · `test_walk_forward_and_metrics.py` |
| Recommandations automatiques | IA-PRD-02 | `POST /api/v1/ai/portfolio-recommendations` (202, job) · `GET /api/v1/ai/portfolio-recommendations` | `test_portfolio_optimisation.py` · `test_portfolio_recommendation_integration.py` |
| Tendances et anomalies | IA-PRD-03 | `GET /api/v1/ai/market-signals/{symbol}` | `test_market_signals.py` · `test_anomaly_detection.py` |
| Performances et risques des actifs | IA-PRD-04 | `GET /api/v1/ai/asset-scores/{symbol}` · fiche actif (Risque et performance attendue) · Modèles d'IA · Mes analyses | `test_asset_scores.py` · `test_asset_score_models.py` |
| Agent qui décide d'acheter ou de vendre | IA-AGT-01 | Agent IA (`/ai-agent`) · `POST /api/v1/ai/agent-runs` | `test_trading_environment.py` · `test_trading_agent_model.py` |
| L'agent analyse historique et informations | IA-AGT-02 | Agent IA › Ce qui pèse dans ses décisions | `test_trading_environment.py` · `test_trading_agent_model.py` |
| L'agent propose des stratégies adaptées | IA-AGT-03 | Agent IA › stratégie proposée · Ce qu'il fait selon le marché | `test_trading_agent_integration.py` · `AiAgentPage.test.tsx` |
| Décisions analysées et évaluées par l'utilisateur | IA-AGT-04 | Agent IA › Journal des décisions · `PUT /api/v1/ai/agent-runs/{id}/decisions/{day}/review` | `test_trading_agent_integration.py` · `agent-text.test.ts` |
| Analyse automatique des sentiments | IA-SNT-01 | `GET /api/v1/ai/sentiment/instruments/{symbol}` · `GET /api/v1/ai/sentiment/status` | `test_sentiment.py` · `test_sentiment_models.py` |
| Tendances émergentes | IA-SNT-02 | `GET /api/v1/ai/sentiment/themes` · `GET /api/v1/ai/sentiment/market` | `test_sentiment.py` · `test_sentiment_integration.py` |
| Sentiment intégré aux modèles | IA-SNT-03 | `GET /api/v1/ai/trend-models` (`sentimentComparison`) · comparaison des modèles, fiche actif et Modèles d'IA | `test_sentiment.py` · `test_trend_features.py` |

## 3.5 AI Stress Testing

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Définir et générer des scénarios | ST-SCN-01, ST-SCN-02 | Stress testing › Scénarios › Composer · `POST /api/v1/risk-lab/scenarios` · `GET /api/v1/risk-lab/scenarios/bounds` | `test_scenario_integration.py` · `scenario-editor.test.ts` |
| Hausse des taux | ST-SCN-03 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| Baisse des marchés | ST-SCN-04 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| Hausse du chômage | ST-SCN-05 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| Récession | ST-SCN-06 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| Hausse du taux de défaut | ST-SCN-07 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| Dégradation des actifs | ST-SCN-08 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| Baisse des revenus | ST-SCN-09 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| Chocs simultanés | ST-SCN-10 | Stress testing › Lancer un test, Scénarios · `GET /api/v1/risk-lab/scenarios` | `test_stress_chain.py` · `test_scenario_integration.py` |
| L'IA identifie les scénarios pertinents | ST-SCN-11 | Stress testing › Scénarios › Quels scénarios comptent · `GET /api/v1/risk-lab/scenarios/rankings/{bankCode}` | `test_scenario_plausibility.py` · `test_scenario_integration.py` |
| Deux catégories d'établissements | ST-BNK-01 | Stress testing (`/stress-testing`) · `GET /api/v1/risk-lab/banks` · `GET /api/v1/risk-lab/banks/{code}` | `test_bank_panel.py` · `test_banks_api.py` |
| Analyse comparative | ST-BNK-02 | Stress testing › Lancer un test › comparaison par type · Scénarios › carte de chaleur | `test_stress_outcome.py` · `test_stress_report.py` |
| Spécificités des modèles bancaires | ST-BNK-03 | Stress testing (`/stress-testing`) · mécanismes M1, M2, M3, M5, M7 (ADR-037 D4) ; M4 et M6 écartés, raison dite | `test_stress_chain.py` |
| Prédire les indicateurs | ST-MDL-01 | Stress testing (`/stress-testing`) · `POST /api/v1/risk-lab/stress-tests` (202, job) | `test_stress_chain.py` · `test_reference_satellite.py` |
| Facteurs les plus influents | ST-MDL-02 | Stress testing › Questions › chocs et facteurs · Modèles › ce qui pèse | `test_stress_attribution.py` · `test_model_comparison_integration.py` |
| Estimer les pertes | ST-MDL-03 | Stress testing (`/stress-testing`) › pertes de crédit, de marché, de revenus, fonds propres | `test_stress_chain.py` · `test_stress_outcome.py` |
| Détecter la vulnérabilité | ST-MDL-04 | Stress testing (`/stress-testing`) › zones | `test_stress_outcome.py` · `test_stress_admin_integration.py` |
| Évaluer la résilience | ST-MDL-05 | Stress testing (`/stress-testing`) › score, besoin en capital, année de franchissement | `test_stress_outcome.py` |
| Comparer les scénarios | ST-MDL-06 | Stress testing › Scénarios › carte de chaleur · `GET /api/v1/risk-lab/scenarios/heatmaps/{bankCode}` | `test_stress_outcome.py` · `test_stress_report.py` |
| Comparer plusieurs modèles | ST-MDL-07 | Stress testing › Modèles · `POST /api/v1/risk-lab/model-comparisons` (202, job) | `test_stress_models.py` · `test_model_comparison_integration.py` |
| Tableaux de bord | ST-RES-01 | Stress testing › Lancer un test · Mes analyses · `GET /api/v1/risk-lab/stress-tests/{runId}/report.pdf` | `test_stress_outcome.py` · `test_stress_report.py` |
| Graphiques | ST-RES-02 | Stress testing › Lancer un test › trajectoires | `test_stress_outcome.py` · `test_stress_report.py` |
| Indicateurs de risque | ST-RES-03 | Stress testing › Lancer un test › fiche de chaque banque | `test_stress_outcome.py` · `test_stress_report.py` |
| Avant et après le scénario | ST-RES-04 | Stress testing › Lancer un test › trajectoires · avant et après par banque | `test_stress_outcome.py` · `test_stress_report.py` |
| Comparaison entre scénarios | ST-RES-05 | Stress testing › Scénarios › carte de chaleur | `test_stress_outcome.py` · `test_stress_report.py` |
| Comparaison par type de banque | ST-RES-06 | Stress testing › Lancer un test › comparaison par type | `test_stress_outcome.py` · `test_stress_report.py` |
| Impact clair de chaque scénario | ST-RES-07 | Stress testing › ligne « À retenir » sous chaque graphique · carte de chaleur | `test_stress_outcome.py` · `test_stress_report.py` |

## 3.6 Explainable AI

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Comprendre pourquoi un modèle prédit | XAI-00 | ExplainCard (tous les écrans IA) | `ExplainCard.test.tsx` · `TrendPredictionCard.test.tsx` |
| Variables les plus contributrices | XAI-INT-01 | ExplainCard · fiche actif › Tendance prévue par l'IA | `test_trend_models.py` · `test_hand_examples.py` |
| Sens de leur contribution | XAI-INT-02 | ExplainCard · fiche actif › Tendance prévue par l'IA | `test_trend_models.py` · `test_hand_examples.py` |
| Facteurs de hausse ou de baisse du risque | XAI-INT-03 | portefeuille › Pourquoi le risque change ? · fiche actif › score de risque | `test_portfolio_recommendation.py` · `recommendations.spec.ts` |
| Caractéristiques de la décision | XAI-INT-04 | ExplainCard · fiche actif › Tendance prévue par l'IA | `test_trend_models.py` · `test_hand_examples.py` |
| XAI sur le stress testing | XAI-ST-01 | Stress testing › Questions · `GET /api/v1/risk-lab/stress-tests/{runId}/explanations` | `test_stress_attribution.py` · `test_stress_test_integration.py` |
| Quels facteurs ont le plus contribué ? | XAI-ST-02 | Stress testing › Questions › Quels chocs ont le plus fait monter le risque ? | `test_stress_attribution.py` · `test_stress_test_integration.py` |
| Pourquoi une banque est-elle plus vulnérable ? | XAI-ST-03 | Stress testing › Questions › Pourquoi cette banque est-elle plus vulnérable ? | `test_stress_attribution.py` · `test_stress_test_integration.py` |
| Quels indicateurs ont influencé les pertes ? | XAI-ST-04 | Stress testing › Questions › Quels indicateurs pèsent le plus sur les pertes ? | `test_stress_attribution.py` · `test_stress_test_integration.py` |
| Pourquoi deux banques divergent-elles ? | XAI-ST-05 | Stress testing › Questions › Pourquoi ces deux banques divergent-elles ? | `test_stress_attribution.py` · `test_stress_test_integration.py` |
| Conventionnelle ou non conventionnelle : pourquoi ? | XAI-ST-06 | Stress testing › Questions › conventionnelle ou islamique | `test_stress_attribution.py` · `test_stress_test_integration.py` |
| Importance des variables | XAI-VIS-01 | `ExplainCard` (web `shared/ui`) | `ExplainCard.test.tsx` |
| Contributions des variables | XAI-VIS-02 | `ExplainCard` (web `shared/ui`) | `ExplainCard.test.tsx` |
| Tableaux explicatifs | XAI-VIS-03 | `ExplainCard` (web `shared/ui`) | `ExplainCard.test.tsx` · `AiModelsPage.test.tsx` |
| Comparaisons entre scénarios | XAI-VIS-04 | fiche actif › avec ou sans sentiment · Agent IA › face à ses références · Stress testing › Scénarios › carte de chaleur | `test_trend_integration.py` · `AiAgentPage.test.tsx` |
| Explications locales et globales | XAI-VIS-05 | `ExplainCard` (web `shared/ui`) | `ExplainCard.test.tsx` · `trend-prediction.spec.ts` |

## 3.7 Module d'actuariat

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Modéliser des produits d'assurance | ACT-00 | Actuariat › Produits · Risques · `POST`, `GET /api/v1/risk-lab/actuarial/ruin-simulations` | `test_product_integration.py` · `test_ruin.py` |
| Modèles prédictifs des primes | ACT-01 | Actuariat › Tarification · `POST`, `GET /api/v1/risk-lab/actuarial/pricing-models` · `POST .../{modelId}/quotes` | `test_pricing.py` · `test_pricing_models.py` |
| Marges de prime | ACT-02 | Actuariat › Marges · `GET /api/v1/risk-lab/actuarial/margins` | `test_margins.py` · `test_pricing_integration.py` |
| Survenance des sinistres | ACT-03 | Actuariat › Sinistralité · `POST`, `GET /api/v1/risk-lab/actuarial/claim-models` · `POST .../{modelId}/probabilities` | `test_calibration.py` · `test_claim_models.py` |
| Provisionnement | ACT-04 | Actuariat › Provisions · `POST`, `GET /api/v1/risk-lab/actuarial/reserving-studies` · `GET .../triangles` | `test_reserving.py` · `test_pricing_integration.py` |

## 4. Sécurité et confidentialité

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| La sécurité est une priorité | SEC-00 | transverse : voir la matrice | `identity.spec.ts` · `GatewaySecurityTest` |
| Authentification sécurisée | SEC-01 | Connexion · Inscription · Vérification d'e-mail · Mot de passe oublié · Profil › 2FA · `/api/v1/auth/*` | `RegistrationAndSessionIntegrationTest` · `RefreshTokenTest` |
| Rôles et autorisations | SEC-02 | Admin › Utilisateurs & rôles (onglet Rôles et permissions) · `@PreAuthorize` · `require_permission` | `AccessControlMatrixIntegrationTest` · `test_access.py` |
| Chiffrement des données sensibles | SEC-03 | transverse : voir la matrice | `AesGcmFieldCipherTest` · `SensitiveDataIntegrationTest` |
| Données financières sécurisées | SEC-04 | Trader | `ProtectionsIntegrationTest` · `MonthlyPartitionsIntegrationTest` |
| Protection des données utilisateurs | SEC-05 | Profil › Mes données · `GET /api/v1/me/export` · `POST /api/v1/me/deletion` | `AccountLifecycleIntegrationTest` · `ProfilePage.test.tsx` |
| Sécurisation des accès | SEC-06 | transverse : voir la matrice | `GatewaySecurityTest` · `GatewayRateLimitTest` |
| Traçabilité | SEC-07 | Admin › Journal d'audit · `GET /api/v1/admin/audit-logs` · `POST …/verification` | `AuditTrailIntegrationTest` · `AuditChainTest` |

## 5. Administration et gestion

| Phrase du sujet | Exigence | Écran et endpoint | Preuve |
|---|---|---|---|
| Comptes et autorisations | ADM-01 | Admin › Utilisateurs & rôles · `/api/v1/admin/users` | `UserAdministrationIntegrationTest` · `UsersPage.test.tsx` |
| Données du marché et actualités | ADM-02 | Admin › Données de marché & actualités (onglets Instruments, Flux d'actualités, Sources de données) | `test_instrument_admin_integration.py` · `test_correlation_completion.py` |
| Formation et contenus | ADM-03 | Admin › Contenus pédagogiques (`/admin/learning-content`, une leçon : `/admin/learning-content/lessons/{slug}`) | `LearningContentRulesTest` · `LearningContentIntegrationTest` |
| Données des modèles d'IA | ADM-04 | Admin › Données IA (`/admin/ai-data`) · `GET /api/v1/ai/datasets` · `PUT /api/v1/ai/datasets/{code}/usage` | `test_ai_datasets.py` · `test_ai_datasets_integration.py` |
| Scénarios de stress | ADM-05 | Admin › Scénarios de stress (`/admin/stress-scenarios`) · `GET`, `POST /api/v1/risk-lab/admin/stress-scenarios` | `test_stress_admin_integration.py` · `StressScenariosPage.test.tsx` |
| Paramètres des simulations | ADM-06 | Admin › Paramètres de simulation · `GET`/`PUT /api/v1/market/engine-settings` · `GET /api/v1/market/model-parameters` | `test_model_parameters.py` · `test_engine_settings.py` |
| Modèles d'IA | ADM-07 | Admin › Modèles IA (`/admin/ai-models`) · `GET /api/v1/ai/trend-models` | `InternalAuditIntegrationTest` · `test_trend_integration.py` |
| Résultats des simulations | ADM-08 | Admin › Résultats (`/admin/results`) · `GET /api/v1/market/admin/results` · `GET /api/v1/ai/admin/results` | `test_backtests_integration.py` · `test_admin_results_integration.py` |
| Utilisateurs et performances | ADM-09 | Admin › Statistiques › Clients et performances · `GET /api/v1/admin/client-performances` | `ClientPerformanceTest` · `ClientPerformancesTest` |
| Scénarios de marché | ADM-10 | Admin › Scénarios de marché (`/admin/market-scenarios`) · `GET`, `POST /api/v1/market/admin/market-scenarios` | `test_scenario_admin_integration.py` · `MarketScenariosPage.test.tsx` |
| Statistiques globales | ADM-11 | Admin › Statistiques › Vue d'ensemble · `GET /api/v1/admin/statistics?days&population` | `StatisticsApiIntegrationTest` · `PlatformModuleTest` |
| Supervision | ADM-12 | Admin › Supervision · `GET /api/v1/admin/supervision` | `DataSourcesHealthTest` · `PrometheusPlatformMetricsTest` |
| Simulateurs recommandés | REF-01 | `docs/benchmark.md` | `docs/benchmark.md` |
