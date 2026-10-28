# Matrice de traçabilité — Floorlight

> Exigence → phase → service et module → écran / endpoint → tests → statut.
> Source des exigences : [`docs/01-cahier-des-charges.md`](01-cahier-des-charges.md) (153 identifiants, tous repris ici ; NFR-11 à NFR-13 ajoutées le 27/10/2026). Plan des phases : [`PROMPTS.md`](../PROMPTS.md).
> Toutes les exigences sont obligatoires, y compris celles que le sujet formule au conditionnel (décision du 26/10/2026).
> Mise à jour à chaque fin d'étape (CLAUDE.md, règle d'or 9). Une ligne ne passe à ✅ qu'avec une preuve dans la colonne « Tests » (test automatisé, commande ou capture).

**Statuts :** ⬜ à faire · 🟨 en cours · ✅ fait et testé · ⏸ reportée (ajout de l'équipe mis en attente, ne bloque pas les autres phases)

**Phases :** P0 Comprendre et planifier · P1 Socle et design system · P2 Identité, sécurité, audit · P2B Mise en ligne · P3 Marchés et données · P4 Trading, portefeuille, risque · P5 Stratégies et backtesting · P6 Académie et Arène · P7 IA marchés et XAI · P8 Stress testing bancaire et XAI · P9 Actuariat · P10 Administration et supervision · P11 Fonctionnalités originales · P12 Qualité finale et soutenance.
Quand deux phases sont indiquées, la première construit l'exigence, la seconde la complète ou la vérifie.

Les colonnes « Service · module » et « Écran » indiquent la **cible prévue** (voir `docs/architecture.md` et `docs/02-design-et-ux.md` §5) ; elles sont corrigées si l'implémentation diffère. Les endpoints sont ajoutés au moment de l'implémentation.

## Avancement

| Statut | Nombre |
|---|---|
| ✅ fait et testé | 34 |
| 🟨 en cours (commencé, critère d'acceptation pas encore entièrement rempli) | 12 |
| ⬜ à faire | 104 |
| ⏸ reportée (Phase 2B en attente) | 3 |

## Exigences

### 0. Contexte

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **CTX-01** | Le client est un expert financier. La plateforme s'adresse à ses collaborateurs et à ses… | P2 · P12 | core-api `identity` | Admin › Utilisateurs & rôles · `POST /api/v1/admin/users` (invitation) · `POST /api/v1/auth/register` | comptes `COLLABORATOR` (invités par l'administrateur) et `CLIENT` (inscrits eux-mêmes) ; ADMIN et INSTRUCTOR réservés aux collaborateurs : `UserAccountTest`, `UserAdministrationIntegrationTest`, `UsersPage.test.tsx` | ✅ |
| **CTX-02** | Les utilisateurs sont de nouveaux traders ou des traders professionnels | étape A · P6 · P12 | web · core-api `learning` | toute l'interface (guidée), raccourcis clavier (`Ctrl+K`) | une seule interface, guidée (étape A, 28/10/2026) : vocabulaire simple, bulle du glossaire sur chaque terme financier, lignes « À retenir », états vides et erreurs qui disent quoi faire (voir EXT-08) ; raccourcis clavier pour les utilisateurs avancés · test avec des utilisateurs novices : P12 (UI-01) | ✅ |
| **CTX-03** | Le simulateur permet de comprendre ET de pratiquer les opérations et les mécanismes de trading… | P6 | core-api `learning` · web | Académie ↔ bulles InfoBubble | — | ⬜ |
| **CTX-04** | Environnement interactif permettant de simuler des opérations financières, d'analyser les… | P3–P5 · P12 | transverse (TRD, ANA, RSK, UI) | — | — | ⬜ |
| **CTX-05** | Une composante d'intelligence artificielle améliore les capacités d'analyse, de prédiction et… | P7–P9 · P12 | transverse (IA, ST, XAI, ACT) | — | — | ⬜ |
| **CTX-06** | N.B. : le document peut être ajusté et accueillir de nouvelles idées et fonctionnalités… | P11 · P12 | transverse (EXT) | — | — | ⬜ |

### 1. Objectifs du projet

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **OBJ-01** | Créer une expérience interactive et pédagogique pour que les nouveaux utilisateurs apprennent… (via FOR-*, UI-01, CTX-02, EXT-08) | P6 | transverse | voir les exigences liées | — | ⬜ |
| **OBJ-02** | S'exercer à la négociation d'actifs financiers : actions, obligations, matières premières et… (via TRD-01 à TRD-05) | P4 | transverse | voir les exigences liées | ordres sur les 4 classes d'actifs et 21 places (TRD-01, TRD-02 ✅) ; suivi des positions et historique en cours (TRD-03, TRD-05) | 🟨 |
| **OBJ-03** | Informations en temps réel : cotations, graphiques et actualités (via UI-06, UI-07) | P3 | transverse | voir les exigences liées | cotations en direct ✅ (tranche 2) · graphiques ✅ (tranches 3 et 4, UI-07) · actualités ✅ (tranche 5c, UI-06) · cotations réelles différées ✅ (tranche 6, UI-06) | ✅ |
| **OBJ-04** | Construire et gérer un portefeuille virtuel (via TRD-04, UI-03) | P4 | transverse | voir les exigences liées | TRD-04 ✅ et UI-03 ✅ : plusieurs portefeuilles en six devises, ordres, positions, conversions tracées, valeur et répartition en temps réel | ✅ |
| **OBJ-05** | Outils d'analyse technique et fondamentale (via ANA-01, ANA-02) | P5 · P3 | transverse | voir les exigences liées | analyse technique ✅ (tranche 4) · fondamentale ✅ (tranche 5b : actions, obligations, matières premières, devises) | ✅ |
| **OBJ-06** | Évaluation et gestion des risques avant et après les transactions (via RSK-01 à RSK-04) | P4 | transverse | voir les exigences liées | RSK-02 ✅ (indicateurs, C5) · RSK-03 en cours (protections ✅ C4, limites et diversification C6) · RSK-01 et RSK-04 : tranche C6 | 🟨 |
| **OBJ-07** | IA pour analyses, prédictions et recommandations (via IA-*) | P7 | transverse | voir les exigences liées | — | ⬜ |
| **OBJ-08** | Module d'AI Stress Testing : résilience des établissements bancaires face à des scénarios… (via ST-*) | P8 | transverse | voir les exigences liées | — | ⬜ |
| **OBJ-09** | Stress Testing appliqué aux banques conventionnelles et non conventionnelles (via ST-BNK-*) | P8 | transverse | voir les exigences liées | — | ⬜ |
| **OBJ-10** | Techniques d'Explainable AI (XAI) pour rendre les résultats des modèles interprétables et… (via XAI-*) | P8 · P7 · P9 | transverse | voir les exigences liées | — | ⬜ |

### 2. Interface utilisateur

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **UI-01** | Interface conviviale et intuitive | P1 · P12 | web `shared/ui`, `app` | tous · page /design | cadre AppShell, barre latérale de docs/02 §5, `routes.test.tsx` (toutes les routes) · test avec 3 utilisateurs en P12 | 🟨 |
| **UI-02** | Tableau de bord personnalisé pour chaque utilisateur | P4 | web `dashboard` · core-api `identity` | Tableau de bord | — | ⬜ |
| **UI-03** | Suivi du portefeuille virtuel de chaque utilisateur | P4 | core-api `portfolio` | Portefeuilles (`/portfolios`, `/portfolios/:id`) · Tableau de bord | valeur totale, liquidités, valeur investie au dernier cours converti, gain depuis le début (C1, C2, F-TRD-02) ; répartition par classe d'actifs et par devise d'exposition, liquidités comprises (C3, `GET /api/v1/portfolios/{id}/allocation`, F-TRD-10) ; mise à jour en temps réel : chaque cours reçu pour un instrument détenu fait relire la valeur, calculée par le serveur (`useLiveValuation`) (`PositionsApiIntegrationTest`, `PortfolioPage.test.tsx`, parcours réels `portfolios.spec.ts`, `positions.spec.ts`) | ✅ |
| **UI-04** | Affichage des positions ouvertes et fermées | P4 | core-api `portfolio` | Portefeuilles › Positions | tranche C3 : deux onglets ; ouvertes avec quantité, prix moyen, dernier cours (heure, source), valeur, P&L latent en montant et en % (F-TRD-11) ; fermées avec dates, prix d'entrée et de sortie, P&L réalisé, durée de détention, motif (`GET /api/v1/portfolios/{id}/positions?status=OPEN|CLOSED`, `PositionsApiIntegrationTest`, `PortfolioPage.test.tsx`, parcours réel `positions.spec.ts`) · tranche C4 : colonne « Protection » des positions ouvertes (stop-loss, take-profit, stop suiveur et son seuil du moment), bouton « Protéger » / « Modifier » (`GET /api/v1/protections`, `PortfolioPage.test.tsx`, parcours réel `protections.spec.ts`, capture `etape-c4-protection.png`) | ✅ |
| **UI-05** | Affichage des performances du portefeuille | P4 | core-api `portfolio` · market-engine | Portefeuilles › Performance | — | ⬜ |
| **UI-06** | Accès à des informations économiques et financières en temps réel | P3 | market-engine (`market-feed`) · core-api `market` | Marchés (cartes « Actualités financières » et « Indicateurs macroéconomiques ») · Fiche actif (carte « Actualités ») · bandeau des cotations · `GET /api/v1/quotes` · `GET /api/v1/market/news` · `GET /api/v1/market/macro-indicators` · STOMP `/topic/quotes/{symbol}`, `/topic/market-status` · `GET /api/v1/market/status` | tranche 1 : catalogue, places et états (`test_catalogue_api.py`, `e2e/markets.spec.ts`) · **tranche 2 : cotations en direct** — modèles F-MKT-01 à 10 (`test_price_models.py`, `test_bond_pricing.py`, `test_market_simulator.py`, `test_price_feed.py`), publication Redis (`test_price_feed_integration.py`), relais et débit limité (`QuoteRestIntegrationTest`, `QuoteThrottleTest`), WebSocket (`QuoteWebSocketIntegrationTest`), interface (`TickerBand.test.tsx`, `MarketsLive.test.tsx`), parcours réel `e2e/realtime.spec.ts` · **tranche 5a : indicateurs macroéconomiques** (taux directeurs, inflation, chômage, PIB des 5 zones des devises, avec période, source et date de récupération) — `GET /api/v1/market/macro-indicators`, F-MAC-01 (`test_macro.py`, `test_macro_sources.py`, `test_macro_integration.py`), interface (`macro.test.ts`, `MacroIndicatorsCard.test.tsx`), parcours réel `e2e/markets.spec.ts` (« indicateurs macroéconomiques ») · **tranche 5c : fil d'actualités** — flux RSS des 5 banques centrales et de Yahoo Finance, lus toutes les 15 min par le processus `news-feed`, titres, dates et liens seulement (`test_news_sources.py`, `test_news_integration.py`, `NewsCard.test.tsx`, parcours réel « actualités ») · **tranche 6 : mode Réel différé** (ADR-007 D17) — cours de Yahoo Finance minute par minute, obligations simulées et étiquetées, repli automatique sur le Simulé annoncé (`test_market_data_provider.py`, `test_provider_health.py`, `test_real_delayed_feed.py`, `test_real_delayed_integration.py`, `QuoteMessageParserTest`, `RealDelayedMode.test.tsx`, `chart-data.test.ts`, parcours réel `e2e/simulation-settings.spec.ts`) · **étape B2 : Réel différé par défaut, deux fournisseurs** (ADR-010) — Yahoo Finance et Banque centrale de Tunisie (USD/TND, EUR/TND), santé et repli par fournisseur, délai publié par place, heure et délai de chaque cotation à l'écran (`test_bct_rates_provider.py`, `test_real_delayed_feed.py`, `test_catalogue_api.py`, `QuoteMessageParserTest`, `quote-freshness.test.ts`, `RealDelayedMode.test.tsx`, parcours réel `e2e/simulation-settings.spec.ts`) · **étape B3 : actualités de 12 éditeurs** (ADR-011) — BBC, FT (sous conditions : mention, pas d'archivage, pas d'IA), BRI, AllAfrica, African Manager, Banque du Canada, 5 banques centrales, Yahoo ; français et anglais ; thèmes ; filtres source, langue, classe d'actifs, instrument ; titres reliés aux instruments cités (`test_news_linking.py`, `test_news_sources.py` RSS 1.0, `test_news_integration.py`, `test_news_feeds_admin_integration.py`, `NewsCard.test.tsx`, `MarketDataPage.test.tsx`, parcours réel « Marchés → fiche actif → actualités ») | ✅ |
| **UI-07** | Visualisation graphique des données financières | P3 | market-engine · web | Fiche actif (PriceChart) · `GET /api/v1/market/instruments/{symbol}/candles` | chandeliers et ligne, unités 1 min → 1 mois, zoom (souris, doigt, clavier), volumes, bougie en cours prolongée en direct, badges et sources (`InstrumentChartCard.test.tsx`, `chart-data.test.ts`, `chart-format.test.ts`, `SegmentedControl.test.tsx`, `test_candles.py`, `test_candles_integration.py`) · parcours réel `e2e/markets.spec.ts` (graphique, axe-core) · 320 px (`e2e/responsive.spec.ts`) · superposition d'indicateurs (`InstrumentChartCard.test.tsx`, parcours réel `e2e/markets.spec.ts`) | ✅ |
| **UI-08** | Affichage des indicateurs de performance et de risque | P4 | core-api `risk` · market-engine | Portefeuilles › Risque et performance, Risque de chaque position · Tableau de bord (widget, tranche C7) | tranche C5 : rendement sur la période, volatilité annualisée, Sharpe, Sortino, drawdown maximal, VaR (« VaR 95 % à 1 jour », trois méthodes), Expected Shortfall, bêta, exposition, concentration ; une bulle du glossaire sur chacun (19 termes, rubrique « Risque », V17) ; phrases « À retenir » ; badges « Synthétique » et mode du moteur ; états vide, historique trop court, erreur (`RiskCard.test.tsx` 7 tests dont « une bulle par indicateur », `risk.test.ts`, parcours réel `risk.spec.ts`, accessibilité WCAG 2.2 AA en sombre et en clair `portfolios.spec.ts`, captures `etape-c5-*.png`) | ✅ |
| **UI-09** | Espace pour consulter les résultats des simulations et des analyses des modèles d'IA | P5 · P7 | market-engine · ai-service · risk-lab | Mes analyses | — | ⬜ |

### 3. Trading et investissement

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **TRD-01** | Passer des ordres d'achat et de vente sur une variété d'actifs financiers | P3 · P4 | market-engine (catalogue) · core-api `trading` | Marchés · Trader (OrderTicket) | catalogue (P3, tranche 1) : 4 classes, 21 instruments, 6 places avec fuseau et horaires de séance (`test_catalogue_api.py`, ADR-007 D1-D2) · catalogue élargi (étape B1, ADR-009) : 62 instruments (27 actions, 14 paires dont USD/TND et EUR/TND, 10 matières premières, 8 obligations, 3 indices non négociables) sur 21 places, pauses de midi, jours fériés et séances écourtées avec leur source, prix de départ cité (`test_catalogue_api.py`, `test_trading_session.py`, `InstrumentPage.test.tsx`, parcours réel `markets.spec.ts`) · ordres (P4, tranche C2, ADR-012 D9) : au marché, à cours limité, stop, stop-limite ; validité jour (clôture de la séance de la place, jours fériés et pause de midi compris) ou jusqu'à annulation ; modification et annulation des ordres en attente ; ordre passé place fermée en attente jusqu'à l'ouverture (`/api/v1/orders/**`, écran Trader, `OrderApiIntegrationTest`, `PendingOrdersIntegrationTest`, `OrderTest`, `OrderRulesTest`, `TradePage.test.tsx`, parcours réel `trading.spec.ts`) | ✅ |
| **TRD-02** | Simulation de l'exécution des ordres | P4 | market-engine `libs/execution-model` · core-api `trading` | Trader · Admin › Paramètres de simulation (coûts d'exécution) | modèle unique en Python (ADR-002 D7, ADR-012 D9-D10) : fourchette, frais, glissement en racine carrée de la taille face au volume quotidien, horaires de séance, exécution partielle ; paramètres par classe d'actifs réglables, versionnés et audités ; chaque exécution enregistrée avec prix, quantité, frais, coûts, dernier prix, versions du modèle et des paramètres, horodatage (`test_costs.py`, `test_execution.py`, `test_executions_integration.py`, `MarketEngineExecutionModelTest`, `OrderApiIntegrationTest`, F-TRD-04 à F-TRD-07, parcours réel `trading.spec.ts`) | ✅ |
| **TRD-03** | Suivi des positions et des transactions | P4 | core-api `trading`, `portfolio` | Portefeuilles · Trader | tranche C2 : positions et journal mis à jour dans la transaction de chaque exécution ; ordres en attente (limite, stop, place fermée) exécutés seuls à chaque prix reçu ; propriétaire prévenu en direct (`/user/queue/orders`) et écrans relus (`PendingOrdersIntegrationTest#aLimitOrderIsExecutedWhenANewPriceReachesItsLimit` : exécution et avis en direct, `useOrderUpdates`) · écran des positions (C3, UI-04) · tranche C4 : ventes déclenchées par un stop-loss, un take-profit ou un stop suiveur, au journal et annoncées en direct comme tout ordre, source visible dans la liste des ordres (`ProtectionsIntegrationTest#aStopLossSellsTheWholePositionWhenThePriceFallsToIt`, `TradePage.test.tsx`) | ✅ |
| **TRD-04** | Gestion d'un portefeuille virtuel | P4 | core-api `portfolio` | Portefeuilles | tranche C1 (ADR-012 D2, D6-D8) : capital initial configurable (100 à 10⁹), devise de référence parmi USD, EUR, GBP, JPY, CHF, TND, liquidités aux décimales de la devise (F-TRD-03), jusqu'à 10 portefeuilles par utilisateur, renommage, réinitialisation confirmée, journal en ajout seul (`/api/v1/portfolios/**`, `PortfolioApiIntegrationTest` 11 tests, `PortfolioTest`, `ReferenceCurrencyTest`, `PortfoliosPage.test.tsx`, parcours réel `portfolios.spec.ts`) ; taux de change du moment, directs, inverses ou croisés par le dollar, avec leur source (`CurrencyCrossingTest`, F-TRD-01) · conversions tracées à chaque achat, vente et frais : taux, paires, source, heure et montant avant conversion, au journal (`OrderApiIntegrationTest#theProfitOfARoundTripIncludesTheCurrencyEffect`, parcours réel `trading.spec.ts`, capture `etape-c2-journal-conversion.png`) | ✅ |
| **TRD-05** | Consultation de l'historique des transactions | P4 | core-api `portfolio` | Historique des transactions | — | ⬜ |
| **RSK-01** | Logique d'évaluation du risque avant chaque transaction | P4 | core-api `risk` | Trader (RiskLight) | — | ⬜ |
| **RSK-02** | Indicateurs de risque d'une position ou d'un portefeuille | P4 | market-engine (formules) · core-api `risk` | Portefeuilles › Risque · `GET /api/v1/portfolios/{id}/risk` · `POST /internal/v1/risk/report` | tranche C5 (ADR-012 D13, F-RSK-01 à F-RSK-10) : volatilité ; VaR historique, paramétrique, Monte Carlo ; Expected Shortfall ; bêta face à l'indice de la devise ; Sharpe, Sortino ; drawdown maximal ; exposition ; concentration HHI ; matrice de corrélation ; duration de Macaulay et modifiée, DV01 et choc +1 point pour les obligations ; par portefeuille et par position, chacun sur un exemple calculé à la main (`test_risk_metrics.py`, `test_value_at_risk.py`, `test_portfolio_history.py`, `test_bond_pricing.py::TestDuration`, `test_risk_integration.py` 12 tests sur un historique choisi, `MarketEngineRiskCalculatorTest`, `RiskApiIntegrationTest` 7 tests, parcours réel `risk.spec.ts`) | ✅ |
| **RSK-03** | Mécanismes de gestion de portefeuille : stop-loss, take-profit, gestion de l'exposition,… | P4 | core-api `trading` (protections), `risk` | Trader (ticket d'ordre) · Portefeuilles › Positions | tranche C4 (ADR-012 D12, F-TRD-12) : stop-loss, take-profit et stop suiveur attachés à une position (`PUT`/`DELETE /api/v1/protections`) ou à un ordre d'achat (`POST /api/v1/orders`, champs de protection), déclenchés automatiquement à chaque cours par une vente au marché de toute la position, une seule fois (clé d'idempotence), audités (`ProtectionTest`, `ProtectionsIntegrationTest`, `protection-form.test.ts`, `TradePage.test.tsx`, `PortfolioPage.test.tsx`, parcours réel `protections.spec.ts`, captures `etape-c4-*.png`) · limites d'exposition et score de diversification : tranche C6 | 🟨 |
| **RSK-04** | Évaluation du risque après la transaction (issu de OBJ-06) | P4 | core-api `risk` | Portefeuilles (BeforeAfter) | — | ⬜ |
| **ANA-01** | Outils d'analyse technique | P3 | market-engine · web | Fiche actif (graphique) · `GET /api/v1/market/instruments/{symbol}/indicators` | SMA, EMA, RSI, MACD, Bollinger, ATR calculés par le serveur, bougies de chauffe (F-ANA-01 à 05 : `test_indicators.py`, `test_indicator_specs.py`, `test_indicators_integration.py`) · volumes (UI-07) · superposés aux prix ou en panneau, légende, bulle « C'est quoi ? » sur chacun (`InstrumentChartCard.test.tsx`, `indicator-data.test.ts`) · parcours réel avec axe-core (`e2e/markets.spec.ts`) · lien vers la leçon : Phase 6 (Académie) | ✅ |
| **ANA-02** | Outils d'analyse fondamentale | P3 | market-engine | Fiche actif › carte « Analyse fondamentale » · `GET /api/v1/market/instruments/{symbol}/fundamentals` | **actions** (5b-1) : comptes 2025 officiels (SEC EDGAR, ESEF) — chiffre d'affaires, résultat, BPA, dividende et sa nature, dette, trésorerie, capitaux propres ; PER, rendement, endettement ou levier bancaire au cours du moment, devise convertie (F-ANA-06 à 10) · **devises** : taux directeurs, inflation et écarts des deux zones (F-MAC-02) · **obligations** (5b-2) : coupon, échéance, rendement actuariel (F-ANA-11), notations S&P, Moody's, Fitch datées et sourcées · **matières premières** : facteurs d'offre et de demande avec la publication à suivre · source et date affichées partout — tests `test_fundamentals.py`, `test_bond_pricing.py::TestYieldToMaturity`, `test_fundamentals_sources.py`, `test_fundamentals_integration.py`, `fundamentals.test.ts`, `InstrumentFundamentalsCard.test.tsx`, parcours réel `e2e/markets.spec.ts` (« fiche fondamentale des 4 classes d'actifs ») | ✅ |
| **ANA-03** | Accès à des données historiques pour des analyses rétrospectives, notamment le backtesting | P3 · P5 | market-engine | Fiche actif (graphique) · Stratégies & backtesting | historique synthétique de 5 ans étiqueté (`test_synthetic_history.py`, `test_candles_integration.py`) · historique réel depuis 2007 par `task data:download` / `task data:import`, sources et licences citées (`test_history_download.py`, `test_history_import_integration.py`, `data/raw/market-history/README.md`) · corrections listées (`test_history_cleaning.py`) · `GET /instruments/{symbol}/candles` · rejeu historique sans anticipation (`test_replay.py`, `test_replay_feed.py`) · backtesting : Phase 5 | 🟨 |
| **ANA-04** | Tester différentes stratégies d'investissement | P5 | market-engine | Stratégies & backtesting | — | ⬜ |
| **ANA-05** | Comparer les performances de plusieurs stratégies | P5 | market-engine | Stratégies & backtesting › Comparaison | — | ⬜ |

### 4. Formation et apprentissage

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **FOR-00** | Le simulateur constitue un outil pédagogique pour se familiariser avec les marchés financiers | P6 | core-api `learning` | Académie | — | ⬜ |
| **FOR-01** | Modules de formation interactifs sur les concepts de trading et d'investissement | P6 | core-api `learning` | Académie › Parcours | — | ⬜ |
| **FOR-02** | Explications sur les différents types d'actifs financiers | P6 | core-api `learning` | Académie › Fiches actifs | — | ⬜ |
| **FOR-03** | Exercices pratiques | P6 | core-api `learning`, `trading` | Académie › Exercices | — | ⬜ |
| **FOR-04** | Simulateurs de stratégies de trading avancées | P6 | core-api `learning` · market-engine | Académie › Stratégies avancées | — | ⬜ |
| **FOR-05** | Scénarios de marché plaçant l'utilisateur dans différentes situations | P6 | core-api `learning` · market-engine | Académie › Scénarios | — | ⬜ |
| **FOR-06** | Concours et défis pour encourager l'engagement | P6 | core-api `challenges` | Arène | — | ⬜ |
| **FOR-07** | Indicateurs de suivi de la progression | P6 | core-api `learning` | Académie › Progression | — | ⬜ |
| **FOR-08** | Évaluations et quiz pour vérifier les connaissances | P6 | core-api `learning` | Académie › Quiz | — | ⬜ |

### 5. Intelligence artificielle

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **IA-00** | Fonctionnalités IA offrant analyse avancée, automatisation et prédiction | P7 | ai-service | — | — | ⬜ |
| **IA-PRD-01** | Prédictions des tendances du marché à partir de données en temps réel et historiques | P7 | ai-service | Fiche actif › Prédiction IA | — | ⬜ |
| **IA-PRD-02** | Recommandations automatiques pour optimiser les portefeuilles virtuels, basées sur… | P7 | ai-service · core-api `trading` | Portefeuilles › Recommandations | — | ⬜ |
| **IA-PRD-03** | Identifier des tendances et des anomalies dans les données financières | P7 | ai-service | Fiche actif (alertes sur le graphique) | — | ⬜ |
| **IA-PRD-04** | Modèles de ML pour analyser les performances et les risques des différents actifs | P7 | ai-service | Marchés · Fiche actif | — | ⬜ |
| **IA-AGT-01** | Agent utilisant des algorithmes avancés d'IA pour prendre des décisions d'achat ou de vente… | P7 | ai-service · `libs/execution-model` | Agent IA | — | ⬜ |
| **IA-AGT-02** | L'agent analyse les données historiques et les informations disponibles sur le marché | P7 | ai-service | Agent IA | — | ⬜ |
| **IA-AGT-03** | L'agent propose des stratégies adaptées aux conditions du marché | P7 | ai-service | Agent IA | — | ⬜ |
| **IA-AGT-04** | Les décisions de l'agent peuvent être analysées et évaluées par l'utilisateur | P7 | ai-service | Agent IA › Journal des décisions | — | ⬜ |
| **IA-SNT-01** | Analyse automatique des sentiments du marché à partir des actualités financières | P7 | ai-service · market-engine | Fiche actif › Sentiment | — | ⬜ |
| **IA-SNT-02** | Identifier les tendances émergentes | P7 | ai-service | Fiche actif › Sentiment | — | ⬜ |
| **IA-SNT-03** | Intégrer le sentiment aux modèles de prédiction et d'aide à la décision | P7 | ai-service | Fiche actif · Agent IA | — | ⬜ |

### 6. AI Stress Testing des établissements bancaires

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **ST-00** | Utiliser l'IA pour réaliser des stress tests sur des banques, afin d'évaluer leur capacité de… | P8 | risk-lab | Stress testing bancaire | — | ⬜ |
| **ST-SCN-01** | Définir des scénarios défavorables | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-02** | Générer des scénarios défavorables | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-03** | Scénario : augmentation importante des taux d'intérêt | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-04** | Scénario : baisse importante des marchés financiers | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-05** | Scénario : augmentation du chômage | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-06** | Scénario : récession économique | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-07** | Scénario : augmentation du taux de défaut des emprunteurs | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-08** | Scénario : dégradation de la qualité des actifs | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-09** | Scénario : baisse importante des revenus | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-10** | Scénario : chocs simultanés sur plusieurs facteurs économiques | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-SCN-11** | L'IA identifie les scénarios pertinents et analyse leurs conséquences potentielles | P8 | risk-lab | Stress testing › Scénarios (ScenarioEditor) | — | ⬜ |
| **ST-BNK-01** | Deux catégories d'établissements : banques conventionnelles et banques non conventionnelles | P8 | risk-lab | Stress testing › Banques | — | ⬜ |
| **ST-BNK-02** | Analyse comparative de leur comportement face aux différents scénarios | P8 | risk-lab | Stress testing › Banques | — | ⬜ |
| **ST-BNK-03** | Prendre en compte les spécificités des modèles bancaires pour évaluer l'impact des chocs sur… | P8 | risk-lab | Stress testing › Banques | — | ⬜ |
| **ST-MDL-01** | Prédire l'évolution de certains indicateurs financiers | P8 | risk-lab | Stress testing › Modèles · Résultats | — | ⬜ |
| **ST-MDL-02** | Identifier les facteurs ayant le plus d'impact sur la situation financière de la banque | P8 | risk-lab | Stress testing › Modèles · Résultats | — | ⬜ |
| **ST-MDL-03** | Estimer les pertes potentielles | P8 | risk-lab | Stress testing › Modèles · Résultats | — | ⬜ |
| **ST-MDL-04** | Détecter les situations de vulnérabilité | P8 | risk-lab | Stress testing › Modèles · Résultats | — | ⬜ |
| **ST-MDL-05** | Évaluer la résilience des établissements bancaires | P8 | risk-lab | Stress testing › Modèles · Résultats | — | ⬜ |
| **ST-MDL-06** | Comparer différents scénarios de stress | P8 | risk-lab | Stress testing › Modèles · Résultats | — | ⬜ |
| **ST-MDL-07** | Comparer plusieurs modèles pour identifier les approches les plus performantes | P8 | risk-lab | Stress testing › Modèles · Résultats | — | ⬜ |
| **ST-RES-01** | Tableaux de bord | P8 | risk-lab | Stress testing › Résultats | — | ⬜ |
| **ST-RES-02** | Graphiques | P8 | risk-lab | Stress testing › Résultats | — | ⬜ |
| **ST-RES-03** | Indicateurs de risque | P8 | risk-lab | Stress testing › Résultats | — | ⬜ |
| **ST-RES-04** | Évolution des performances avant et après le scénario de stress | P8 | risk-lab | Stress testing › Résultats | — | ⬜ |
| **ST-RES-05** | Comparaison entre différents scénarios | P8 | risk-lab | Stress testing › Résultats | — | ⬜ |
| **ST-RES-06** | Comparaison entre banques conventionnelles et non conventionnelles | P8 | risk-lab | Stress testing › Résultats | — | ⬜ |
| **ST-RES-07** | L'utilisateur visualise clairement l'impact de chaque scénario sur les indicateurs étudiés | P8 | risk-lab | Stress testing › Résultats | — | ⬜ |

### 7. Explainable AI (XAI)

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **XAI-00** | Permettre de comprendre pourquoi un modèle d'IA produit une prédiction ou une évaluation de… | P7 · P8 · P9 | ai-service · risk-lab | ExplainCard (tous les écrans IA) | — | ⬜ |
| **XAI-INT-01** | Les variables ayant le plus contribué à une prédiction | P7 | ai-service · risk-lab `ml/` | ExplainCard | — | ⬜ |
| **XAI-INT-02** | Le sens de leur contribution (augmente ou diminue le résultat) | P7 | ai-service · risk-lab `ml/` | ExplainCard | — | ⬜ |
| **XAI-INT-03** | Les facteurs expliquant une augmentation ou une diminution du risque | P7 | ai-service · risk-lab `ml/` | ExplainCard | — | ⬜ |
| **XAI-INT-04** | Les principales caractéristiques ayant influencé la décision du modèle | P7 | ai-service · risk-lab `ml/` | ExplainCard | — | ⬜ |
| **XAI-ST-01** | Les techniques XAI expliquent les résultats du stress testing | P8 | risk-lab | Stress testing › Questions | — | ⬜ |
| **XAI-ST-02** | Quels facteurs ont le plus contribué à l'augmentation du risque ? | P8 | risk-lab | Stress testing › Questions | — | ⬜ |
| **XAI-ST-03** | Pourquoi une banque est-elle plus vulnérable à un scénario donné ? | P8 | risk-lab | Stress testing › Questions | — | ⬜ |
| **XAI-ST-04** | Quels indicateurs ont le plus influencé la prédiction des pertes ? | P8 | risk-lab | Stress testing › Questions | — | ⬜ |
| **XAI-ST-05** | Pourquoi deux banques réagissent-elles différemment au même scénario ? | P8 | risk-lab | Stress testing › Questions | — | ⬜ |
| **XAI-ST-06** | Quels facteurs expliquent la différence entre une banque conventionnelle et une banque non… | P8 | risk-lab | Stress testing › Questions | — | ⬜ |
| **XAI-VIS-01** | Graphiques d'importance des variables | P7 · P8 | web `shared/ui` · ai-service · risk-lab | ExplainCard | — | ⬜ |
| **XAI-VIS-02** | Visualisations des contributions des variables (ex. waterfall SHAP) | P7 · P8 | web `shared/ui` · ai-service · risk-lab | ExplainCard | — | ⬜ |
| **XAI-VIS-03** | Tableaux explicatifs | P7 · P8 | web `shared/ui` · ai-service · risk-lab | ExplainCard | — | ⬜ |
| **XAI-VIS-04** | Comparaisons entre scénarios | P7 · P8 | web `shared/ui` · ai-service · risk-lab | ExplainCard | — | ⬜ |
| **XAI-VIS-05** | Explications locales et/ou globales des modèles | P7 · P8 | web `shared/ui` · ai-service · risk-lab | ExplainCard | — | ⬜ |

### 8. Module d'actuariat

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **ACT-00** | Module permettant de modéliser des produits d'assurance et de simuler les différents aspects… | P9 | risk-lab | Actuariat › Gestion des risques | — | ⬜ |
| **ACT-01** | Les utilisateurs créent des modèles prédictifs pour estimer les primes d'assurance selon les… | P9 | risk-lab | Actuariat › Tarification | — | ⬜ |
| **ACT-02** | Prédire les marges de prime : différence entre primes collectées et sinistres attendus, pour… | P9 | risk-lab | Actuariat › Marges | — | ⬜ |
| **ACT-03** | Modéliser les conditions de survenance de sinistres : probabilité qu'un sinistre survienne… | P9 | risk-lab | Actuariat › Sinistralité | — | ⬜ |
| **ACT-04** | Estimer le montant des indemnisations (provisionnement des sinistres) : l'argent à rembourser… | P9 | risk-lab | Actuariat › Provisionnement | — | ⬜ |

### 9. Sécurité et confidentialité

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **SEC-00** | La sécurité des données des utilisateurs est une priorité | P2 | transverse | — | SEC-01, 02, 03, 05, 06, 07 ✅ (SEC-06 complétée en P3 : événements WebSocket) ; reste SEC-04 (données financières, P4) · ADR-005, ADR-007 D7 | 🟨 |
| **SEC-01** | Authentification sécurisée des comptes | P2 | core-api `identity` · gateway | Connexion · Inscription · Vérification d'e-mail · Mot de passe oublié · Profil › 2FA · `/api/v1/auth/*` | `RegistrationAndSessionIntegrationTest` (inscription, vérification, cookie HttpOnly/Secure/Strict, rotation, réutilisation détectée, déconnexion) · **rafraîchissements simultanés** (ADR-005 §10) : fenêtre de grâce de 10 s, même paire, réutilisation au-delà (`RefreshTokenTest`, `RefreshGracePeriodIntegrationTest`), un seul renouvellement entre onglets (`session-refresh.test.ts`), parcours réel `e2e/session-refresh.spec.ts` · `BruteForceProtectionIntegrationTest` · `ConcurrentLoginIntegrationTest` (connexions simultanées d'un compte, P3) · `TotpIntegrationTest` + `TotpTest` (RFC 6238) · `PasswordResetIntegrationTest` · `PasswordPolicyTest` · gateway `GatewaySecurityTest` · `LoginPage.test.tsx`, `RegisterPage.test.tsx` · `e2e/identity.spec.ts` (parcours réel avec Mailpit) · captures `docs/captures/phase-2/` | ✅ |
| **SEC-02** | Gestion des rôles et des autorisations | P2 | core-api `identity` · tous les services | Admin › Utilisateurs & rôles (onglet Rôles et permissions) · `@PreAuthorize` · `require_permission` | 4 rôles, 25 permissions fines (V3) · `AccessControlMatrixIntegrationTest` (71 cas : chaque rôle × chaque zone protégée) · services Python : `test_access.py`, `test_route_protection.py` · `access-control.test.tsx` · `RolesMatrix` | ✅ |
| **SEC-03** | Chiffrement des données sensibles | P2 | core-api `identity`, `shared` | — | HTTPS local (port 5443) : certificat de `task cert` reconnu par le système grâce à mkcert, autosigné en CI (ADR-005 §3, captures `docs/captures/phase-3/https-local-*.png`) · Argon2id · AES-256-GCM par convertisseur JPA (`AesGcmFieldCipherTest`, `SensitiveDataIntegrationTest`) · clés générées par `task env`, jamais dans git | ✅ |
| **SEC-04** | Gestion sécurisée des données financières | P2 | core-api `trading`, `portfolio` | Trader | fondations : fonction d'ajout seul réutilisable (`reject_append_only_change`, V4), verrou pessimiste (rafraîchissement) · P4 (ADR-012 D7, D9) : exécution, liquidités, position et journal dans une seule transaction, portefeuille verrouillé ; deux ordres simultanés sans double dépense (`OrderApiIntegrationTest#twoSimultaneousOrdersNeverSpendTheSameCashTwice`) ; verrou optimiste contre une annulation pendant une exécution ; clé d'idempotence (`#theSameKeySentTwiceCreatesOneOrderAndSpendsOnce`) ; montants en `BigDecimal` aux décimales de la devise (F-TRD-03) ; journal et exécutions en ajout seul (déclencheurs, `PortfolioApiIntegrationTest#theJournalCannotBeChangedAfterTheFact`) | ✅ |
| **SEC-05** | Protection des données utilisateurs | P2 | core-api `identity` | Profil › Mes données · `GET /api/v1/me/export` · `POST /api/v1/me/deletion` | e-mail chiffré et pseudonyme seulement · export JSON et suppression (`AccountLifecycleIntegrationTest`, `ProfilePage.test.tsx`) · aucune donnée personnelle dans les logs ni le journal d'audit (`SensitiveDataIntegrationTest`) | ✅ |
| **SEC-06** | Sécurisation des accès aux différentes fonctionnalités | P2 · P3 | gateway · tous les services | — | gateway : JWT, routes publiques explicites, rate limiting Redis (`GatewaySecurityTest`, `GatewayRateLimitTest`) · core-api : `AccessTokenSecurityIntegrationTest`, `InjectionIntegrationTest` · **événements WebSocket (P3)** : jeton vérifié sur STOMP CONNECT, abonnements par permission sur liste fermée, SEND refusé, origine contrôlée, connexion fermée à l'expiration du jeton (`QuoteWebSocketIntegrationTest` 9 cas, `StompDestinationPolicyTest`, ADR-007 D7) · services Python protégés par défaut, `market:read` sur le catalogue et l'état du marché (`test_catalogue_api.py`) · validation (Bean Validation, Pydantic, zod) | ✅ |
| **SEC-07** | Traçabilité des opérations importantes | P2 | core-api `audit` | Admin › Journal d'audit · `GET /api/v1/admin/audit-logs` · `POST …/verification` | `AuditTrailIntegrationTest` (ajout seul imposé par la base, même transaction, 16 écritures simultanées, ligne modifiée ou supprimée détectée trigger contourné) · `AuditChainTest` (HMAC calculé à la main), `AuditChainVerifierTest` · `AuditLogPage.test.tsx` · capture `journal-audit-verifie.png` · actions des autres services par boîte d'envoi et jeton de service, une seule fois chacune (`InternalAuditIntegrationTest`, ADR-007 D12) | ✅ |

### 10. Administration et gestion

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **ADM-01** | Les comptes utilisateurs et leurs autorisations | P2 · P10 | core-api `identity` | Admin › Utilisateurs & rôles · `/api/v1/admin/users` | liste, recherche (pseudonyme ou e-mail exact), filtres, invitation, rôles, désactivation (archivage), déverrouillage, 2FA réinitialisée, chaque action auditée : `UserAdministrationIntegrationTest`, `UsersPage.test.tsx`, `e2e/identity.spec.ts` | ✅ |
| **ADM-02** | Les données du marché et les actualités | P3 · P10 | market-engine · core-api `audit` | Admin › Données de marché & actualités (onglets Instruments, Flux d'actualités, Sources de données) · `GET`/`POST /api/v1/market/admin/instruments`, `PUT …/{symbol}`, `…/{symbol}/status` · `GET /api/v1/market/data-sources`, `PUT …/{code}` · `GET`/`POST /api/v1/market/news-feeds`, `PUT …/{code}`, `…/{code}/status` | **instruments** (étape 7c, ADR-007 D20) : liste, recherche, ajout des 4 classes (modèle de la classe, historique synthétique, corrélations complétées F-MKT-17), modification descriptive, archivage, audités (`test_instrument_definition.py`, `test_correlation_completion.py`, `test_replay_bounds.py`, `test_instrument_admin_integration.py`, `instrument-admin.test.ts`, `MarketDataPage.test.tsx`) · **sources** : nom, lien, licence corrigés, audités · **flux d'actualités** (étape 7b, ADR-007 D19) : liste, recherche, ajout, modification, archivage, adresse publique vérifiée (SSRF) · parcours réel `e2e/market-data.spec.ts` | ✅ |
| **ADM-03** | Les modules de formation et les contenus pédagogiques | P6 · P10 | core-api `learning` | Admin › Contenus pédagogiques | — | ⬜ |
| **ADM-04** | Les données utilisées par les modèles d'IA | P7 · P10 | ai-service | Admin › Données IA | — | ⬜ |
| **ADM-05** | Les scénarios de stress testing | P8 · P10 | risk-lab | Admin › Scénarios de stress | — | ⬜ |
| **ADM-06** | Les paramètres des simulations | P3 · P10 | market-engine · core-api `audit` | Admin › Paramètres de simulation · `GET`/`PUT /api/v1/market/engine-settings` · `GET /api/v1/market/model-parameters` · `PUT …/instruments/{symbol}`, `…/curves/{currency}` | mode des données (Simulé, Rejeu historique, Réel différé avec l'état du fournisseur), date de départ et vitesse du rejeu, conflit 409, **paramètres des modèles** (dérives, volatilités, sauts, retour à la moyenne, courbes des taux : `test_model_parameters.py`, `test_engine_settings.py`, `test_model_parameters_integration.py`, `model-parameters.test.ts`, parcours réel « règle la volatilité de Coca-Cola ») ; création et archivage avec l'instrument (ADM-02), changement suivi par le fil dans la seconde, audité (`SimulationSettingsPage.test.tsx`, `test_engine_settings_integration.py`, `InternalAuditIntegrationTest`, parcours réel `e2e/simulation-settings.spec.ts`) · coûts du modèle d'exécution par classe d'actifs, réglés, versionnés et audités (`GET`/`PUT /api/v1/market/execution-parameters`, ADR-012 D10, `test_executions_integration.py::TestParameters`, `SimulationSettingsPage.test.tsx`) | ✅ |
| **ADM-07** | Les modèles d'IA utilisés par la plateforme | P7 · P10 | ai-service · risk-lab · MLflow | Admin › Modèles IA | — | ⬜ |
| **ADM-08** | Les résultats des simulations | P10 | market-engine · ai-service · risk-lab | Admin › Résultats | — | ⬜ |
| **ADM-09** | Les utilisateurs et leurs performances | P10 | core-api `admin` | Admin › Utilisateurs & rôles (performances) | — | ⬜ |
| **ADM-10** | Les différents scénarios de marché | P6 · P10 | market-engine · core-api `learning` | Admin › Scénarios de marché | — | ⬜ |
| **ADM-11** | Consulter les statistiques globales de la plateforme | P10 | core-api `admin` | Admin › Statistiques | — | ⬜ |
| **ADM-12** | Superviser le fonctionnement de la plateforme | P10 | Prometheus · Grafana · core-api `admin` | Admin › Supervision | écran `/admin/supervision` · `SupervisionPage.test.tsx` · `e2e/supervision.spec.ts` · captures de panne (base, service) · écran complet en P10 | 🟨 |

### 11. Benchmark des simulateurs existants

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **REF-01** | Se familiariser avec les salles de marché et les simulateurs en s'inscrivant à l'un des… | P0 | documentation | `docs/benchmark.md` | `docs/benchmark.md` (15 sites du sujet + 13 alternatives) · inscription sur Investopedia Simulator le 26/10/2026, analyse §6, 3 captures `docs/captures/ref-01/` | ✅ |

### 12. Fonctionnalités originales (ajouts de l'équipe — N.B. du sujet)

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **EXT-01** | Machine à remonter le temps | P11 | market-engine · core-api `learning` | Académie › Scénarios | — | ⬜ |
| **EXT-02** | Duel contre l'IA | P11 | ai-service · core-api `challenges` | Arène | — | ⬜ |
| **EXT-03** | Coach de débriefing | P11 | core-api `learning`, `portfolio` | Portefeuilles (positions fermées) | — | ⬜ |
| **EXT-04** | Marché tunisien | P11 | market-engine | Marchés | — | ⬜ |
| **EXT-05** | Filtre de conformité islamique | P11 | core-api `risk` | Portefeuilles | — | ⬜ |
| **EXT-06** | Laboratoire de courbe des taux | P11 | market-engine | Fiche actif (obligations) | — | ⬜ |
| **EXT-07** | Audit chaîné et vérifiable | P2 | core-api `audit` | Admin › Journal d'audit | voir SEC-07 · bouton « Vérifier l'intégrité » : ligne altérée désignée et expliquée | ✅ |
| **EXT-08** | Interface guidée et glossaire central (remplace le Mode Découverte / Pro, 28/10/2026) | P1 · étape A · P6 | web · core-api `learning` | toute l'interface · bulles « C'est quoi ? » · `GET /api/v1/glossary` (public) | **A1** : Mode Pro, palette daltonien et panneau de préférences retirés (V7, `e2e/navigation.spec.ts`) · **A2** : glossaire central, 85 termes en 8 rubriques (V8, V9), exemple chiffré imposé par la base (`GlossaryIntegrationTest`, `GatewaySecurityTest`, `glossary.test.ts` : codes de l'interface = codes du glossaire) · **A3** : bulle sur chaque terme financier des écrans (`InfoBubble.test.tsx`, `MarketsPage.test.tsx`, `InstrumentPage.test.tsx`, `KpiCard.test.tsx`, `states.test.tsx`), états vides qui disent quoi faire, parcours réels `e2e/markets.spec.ts`, `e2e/simulation-settings.spec.ts` · captures `docs/captures/phase-4/etape-a-*.png` · ADR-008 · lien de chaque terme vers sa leçon : Phase 6 (CTX-03) | ✅ |
| **EXT-09** | Assistant pédagogique conversationnel | P11 | ai-service (adaptateur) · core-api `learning` | Académie | — | ⬜ |

### 13. Exigences non fonctionnelles (ajouts de l'équipe)

| ID | Exigence (résumé) | Phase | Service · module | Écran / endpoint | Tests | Statut |
|---|---|---|---|---|---|---|
| **NFR-01** | Performance | P3 · P4 | transverse | — | prix affiché moins d'1 s après sa génération : **mesuré dans le navigateur, 14 à 28 ms** (`e2e/realtime.spec.ts`, plateforme réelle, CI) ; métrique `floorlight.quotes.delivery` · rapport de risque (C5) : 78 à 102 ms par la passerelle, mesuré sur la plateforme réelle · à venir : API p95 < 300 ms mesurée en continu (P4, tranche C7), jobs asynchrones (P5) | 🟨 |
| **NFR-02** | Accessibilité | P12 (continu) | web | tous les écrans | axe-core WCAG 2.2 AA (`e2e/design-system.spec.ts`, `e2e/navigation.spec.ts`, `e2e/identity.spec.ts` : connexion, inscription, profil, utilisateurs, journal d'audit ; `e2e/markets.spec.ts` : marchés, fiche actif avec graphique, bandeau des cotations à toutes les positions) · navigation clavier · variantes `--*-text` ≥ 4,5:1 (`semantic-text-colors.test.ts`) · à refaire sur chaque nouvel écran | 🟨 |
| **NFR-03** | Responsive | P1 · P3 | web | tous les écrans | `e2e/responsive.spec.ts` (1280, 768, 390 et 320 px : aucun défilement horizontal, Marchés compris) · barre latérale repliée < 1024 px · barre du haut compacte (ADR-007 D4) | ✅ |
| **NFR-04** | Thèmes sombre et clair en un clic, thème du système par défaut, une seule palette gain / perte | P1 · étape A | web `styles/tokens.css`, `ThemeToggle` · core-api `identity` | barre du haut (bouton soleil / lune) · pages publiques · `GET`/`PUT /api/v1/me/preferences` (`theme` vide = système) | `tokens.test.ts` (contrastes WCAG des 2 thèmes) · `semantic-text-colors.test.ts` · `preferences-store.test.ts` (système, choix mémorisé) · `ThemeToggle.test.tsx` (bascule, profil, choix fait avant la connexion) · `AccountLifecycleIntegrationTest` (thème vide puis choisi, plus de mode ni de palette) · `e2e/navigation.spec.ts` (système clair → bouton → mémorisé après rechargement) · `e2e/design-system.spec.ts` (2 thèmes + axe) · étape A du 28/10/2026, ADR-004 §4 | ✅ |
| **NFR-05** | Observabilité | P1 · P10 | infra (Prometheus, Grafana) · tous les services | Admin › Supervision | `libs/observability` (22 tests) · `AccessLogFilterTest` · `AccessLogWebFilterTest` · `CoreApiIntegrationTest` (Prometheus) · vérifié : même correlationId dans les logs gateway → core-api ; 6 cibles Prometheus up ; tableau Grafana provisionné ; 12 healthchecks | ✅ |
| **NFR-06** | Tests | P1 (continu) | CI GitHub Actions | — | CI verte (9 jobs) · `task check` vert le 27/10/2026 : 173 tests web, 228 core-api, 82 gateway, 119 Python, 52 Playwright (+ 30 sur la plateforme, `task test:e2e:stack`) · couverture du domaine et parcours critiques à venir | 🟨 |
| **NFR-07** | Déploiement | P1 | Docker Compose · Taskfile | — | `task up` : 12 conteneurs en bonne santé, HTTPS · `task seed` : un compte par rôle (ADR-005 §7) · données de démonstration racontant une histoire en P12 | 🟨 |
| **NFR-08** | Documentation | P1 · P12 | documentation | — | `README.md` · `docs/architecture.md` (C4, flux d'authentification) · contrats `apps/web/openapi/` · ADR-001 à 006 · guides utilisateur et soutenance en P12 | 🟨 |
| **NFR-09** | Reproductibilité ML | P7 | ai-service · risk-lab · MLflow | Admin › Modèles IA | — | ⬜ |
| **NFR-10** | Avertissement | P1 · P4 | web | bandeau global (`DisclaimerBanner`, `LiveDisclaimerBanner`) | bandeau sur chaque écran (`src/app/routes.test.tsx`) · texte selon le mode du moteur, décision du 28/10/2026 : Réel différé, Simulé, repli, fil arrêté, Rejeu, mode inconnu (`disclaimer.test.ts`) · `e2e/navigation.spec.ts` (page d'accueil, et une fois connecté sur la plateforme réelle) | ✅ |
| **NFR-11** | Base PostgreSQL hébergée sur Supabase (préprod et prod), Data API désactivée | P2B (en attente) | infra · tous les services | — | ADR-006 · à faire : migrations appliquées sur Supabase, Data API désactivée, TLS, sauvegarde | ⏸ reportée (Phase 2B en attente) |
| **NFR-12** | Mise en ligne HTTPS, déploiement automatique depuis `main`, préproduction | P2B (en attente) | GitHub Actions · infra | URL publique | ADR-006 · à faire : URL publique, déploiement préprod puis prod | ⏸ reportée (Phase 2B en attente) |
| **NFR-13** | Référencement des pages publiques (SEO) | P2B (en attente) | web | pages publiques · `sitemap.xml` · `robots.txt` | à faire : pré-rendu, Lighthouse SEO ≥ 95, `noindex` des pages connectées | ⏸ reportée (Phase 2B en attente) |
