# Formules financières et actuarielles — Floorlight

> Une fiche par formule utilisée dans le code (CLAUDE.md §9, règle d'or 5). Une formule n'est « faite » que si sa fiche existe **et** si un test reproduit l'exemple calculé à la main de la fiche.
>
> Les fiches arrivent phase par phase : 3 (marché), 4 (trading et risque), 5 (backtesting), 6 (options), 7 (IA), 8 (stress testing), 9 (actuariat).

---

## Conventions

| Sujet | Règle |
|---|---|
| Montants | `BigDecimal` (Java, `RoundingMode.HALF_EVEN`) ou `Decimal` (Python). Jamais `float` pour de l'argent. |
| Statistiques | `float64` autorisé (rendements, volatilité, VaR, ML). |
| Rendements | toujours nommés `simpleReturn` ($R_t = P_t / P_{t-1} - 1$) ou `logReturn` ($r_t = \ln(P_t / P_{t-1})$). |
| Annualisation | `TRADING_DAYS_PER_YEAR = 252` : volatilité × $\sqrt{252}$, rendement moyen journalier × 252. |
| VaR et ES | nombre **positif = perte** ; toujours avec niveau de confiance et horizon (« VaR 95 % à 1 jour »). |
| Taux | décimaux dans le code (`0.05`), pourcentages à l'affichage (« 5,00 % »). |
| Notation | les formules sont écrites en LaTeX (`$…$`), affiché par GitHub et VS Code. |

---

## Modèle de fiche

Copier ce bloc pour chaque nouvelle formule. Identifiant : `F-<DOMAINE>-<NN>` (domaines : `MKT` marché, `ANA` analyse technique, `EDU` schémas de l'Académie, `MAC` macroéconomie, `TRD` trading, `RSK` risque, `STR` stratégies, `OPT` options, `AI` IA, `ST` stress testing, `ACT` actuariat).

```markdown
### F-XXX-00 — Nom de la formule

- **Exigences :** RSK-02, …
- **Définition :**

  $$ formule $$

- **Variables :**

  | Symbole | Signification | Unité | Domaine de validité |
  |---|---|---|---|
  | $x$ | … | USD, %, années… | $x > 0$ |

- **Hypothèses et limites :** …
- **Source :** auteur, titre, année, page (ou norme : IFSB-23 §…, Bâle…).
- **Exemple calculé à la main :**

  | Donnée | Valeur |
  |---|---|
  | … | … |

  Étapes : … → **résultat attendu = …** (arrondi : …)

- **Implémentation :** `services/<service>/app/domain/<fichier>.py::<fonction>` ou `…/domain/<Classe>.java#<méthode>`
- **Test :** `…/test_<fichier>.py::test_<cas>` ou `…Test.java#<cas>` — reproduit l'exemple ci-dessus.
- **Affichage :** libellé et unité à l'écran, bulle « C'est quoi ? » associée.
```

---

## Index

| Identifiant | Nom | Exigences | Implémentation | Test | Statut |
|---|---|---|---|---|---|
| F-MKT-01 | Mouvement brownien géométrique (GBM) | UI-06, ADM-06 | `market-engine/app/domain/price_models.py::gbm_step` | `test_price_models.py::TestGeometricBrownianMotion` | ✅ |
| F-MKT-02 | Diffusion à sauts de Merton | UI-06, ADM-06 | `price_models.py::merton_step`, `merton_jump_compensator` | `TestMertonJumpDiffusion` | ✅ |
| F-MKT-03 | Ornstein-Uhlenbeck / Vasicek (pas exact) | UI-06, ADM-06 | `price_models.py::ornstein_uhlenbeck_step` | `TestOrnsteinUhlenbeck` | ✅ |
| F-MKT-04 | Courbe de Nelson-Siegel et son ajustement | UI-06, ANA-03, EXT-06 | `price_models.py::nelson_siegel_yield`, `fit_nelson_siegel`, `fit_common_decay_time` | `TestNelsonSiegel` | ✅ |
| F-MKT-05 | Chocs corrélés par Cholesky | UI-06, ADM-06 | `price_models.py::cholesky_factor`, `correlation_defaults.py` | `TestCholesky`, `TestDefaultCorrelations` | ✅ |
| F-MKT-06 | Prix d'une obligation à taux fixe | UI-06, ANA-02 | `bond_pricing.py::clean_price` | `test_bond_pricing.py` | ✅ |
| F-MKT-07 | Temps de séance (annualisation) | UI-06 | `trading_session.py::trading_seconds_per_year` | `test_trading_session.py::test_trading_seconds_per_year_follows_the_length_of_a_session` | ✅ |
| F-MKT-08 | Volume d'un tick | UI-06 | `quote.py::tick_volume` | `TestQuotes::test_tick_volume_is_the_share_of_the_average_daily_volume` | ✅ |
| F-MKT-09 | Arrondi au pas de cotation | UI-06, TRD-02 | `quote.py::round_to_tick` | `TestQuotes::test_prices_are_rounded_to_the_tick_half_to_even` | ✅ |
| F-MKT-10 | Variation depuis la clôture précédente | UI-06 | `core-api market/domain/Quote.java#changeRatio` | `QuoteTest#theChangeIsMeasuredFromThePreviousClose` | ✅ |
| F-MKT-11 | Bougies : agrégation OHLCV et journée de bourse | UI-07, ANA-03 | `candles.py::CandleAggregator`, `bucket_start`, `trading_date`, `aggregate_daily` ; `session_volume.py` (EXT-240) | `test_candles.py`, `test_session_volume.py`, `test_real_delayed_feed.py` | ✅ |
| F-MKT-12 | Historique synthétique à rebours | ANA-03 | `synthetic_history.py::daily_closes_backward`, `candles_from_closes`, `factor_paths_backward` | `test_synthetic_history.py` | ✅ |
| F-MKT-13 | Corrélations estimées sur l'historique | ANA-03, ADM-06 | `correlation_estimate.py::log_returns`, `daily_changes`, `estimate_correlation` | `test_correlation_estimate.py` | ✅ |
| F-MKT-14 | Correction des erreurs de l'historique des devises | ANA-03 | `history_cleaning.py::clean_currency_history` | `test_history_cleaning.py` | ✅ |
| F-MKT-15 | Rejeu : chemin d'une journée contraint par ses prix réels | ANA-03, ADM-06 | `replay.py::intraday_path`, `price_at`, `extremes_in_order` | `test_replay.py` | ✅ |
| F-MKT-16 | Rejeu : horloge virtuelle et avancement dans la journée | ANA-03, ADM-06 | `replay.py::ReplayClock`, `day_progress`, `next_opening`, `session_close` ; `replay_feed_builder.py::replay_start` | `test_replay.py`, `test_replay_feed.py` | ✅ |
| F-MKT-17 | Corrélations complétées pour un facteur sans historique réel | ADM-02, ADM-06 | `correlation_completion.py::complete_correlation` ; `simulation_factory.py::simulation_correlation` | `test_correlation_completion.py`, `test_simulation_correlation.py` | ✅ |
| F-MKT-18 | Données de départ d'un instrument : prix, volatilité, volume moyen, pas de cotation | TRD-01, TRD-02 | `reference_statistics.py::reference_statistics`, `tick_size_for` | `test_reference_statistics.py` | ✅ |
| F-MKT-19 | Variation sur une période (1 jour à tout l'historique) | UI-06, OBJ-03 | `market_overview.py::period_statistics`, `change_since` | `test_market_overview.py` | ✅ |
| F-MKT-20 | Amplitude du jour | UI-06 | `market_overview.py::period_statistics` | `test_market_overview.py` | ✅ |
| F-MKT-21 | Volatilité annualisée d'une période | UI-06 | `market_overview.py::period_statistics` (F-RSK-01) | `test_market_overview.py` | ✅ |
| F-MKT-22 | Activité relative (volume de la période sur son habitude) | UI-06 | `market_overview.py::relative_volume` | `test_market_overview.py` | ✅ |
| F-MKT-27 | Courbe d'exemple d'une fiche publique (Simulé) | UI-06, EXT-244 | `apps/web …/markets/utils/simulated-demo.ts` | `simulated-demo.test.ts` | ✅ |
| F-ANA-01 | Moyennes mobiles simple (SMA) et exponentielle (EMA) | ANA-01, UI-07 | `indicators.py::sma`, `ema` | `test_indicators.py::TestMovingAverages` | ✅ |
| F-ANA-02 | RSI de Wilder | ANA-01 | `indicators.py::rsi`, `wilder` | `TestRelativeStrengthIndex` | ✅ |
| F-ANA-03 | MACD, signal et histogramme | ANA-01 | `indicators.py::macd` | `TestMacd` | ✅ |
| F-ANA-04 | Bandes de Bollinger | ANA-01 | `indicators.py::bollinger` | `TestBollinger` | ✅ |
| F-ANA-05 | Étendue vraie et ATR de Wilder | ANA-01 | `indicators.py::true_ranges`, `atr` | `TestAverageTrueRange` | ✅ |
| F-ANA-06 | PER (cours / BPA dilué), devise convertie au cours du moment | ANA-02 | `fundamentals.py::price_earnings_ratio`, `convert` | `test_fundamentals.py::TestPriceEarningsRatio`, `TestConversion` | ✅ |
| F-ANA-07 | Rendement du dividende | ANA-02 | `fundamentals.py::dividend_yield` | `test_fundamentals.py::test_the_dividend_yield_is_the_dividend_over_the_price` | ✅ |
| F-ANA-08 | Dette nette et endettement (dette nette / capitaux propres) | ANA-02 | `fundamentals.py::net_debt`, `gearing` | `test_fundamentals.py::TestDebt` | ✅ |
| F-ANA-09 | Levier d'une banque (actif / capitaux propres) | ANA-02 | `fundamentals.py::bank_leverage` | `TestDebt::test_a_bank_is_measured_by_its_leverage` | ✅ |
| F-ANA-10 | Croissance sur un an (simpleReturn) | ANA-02 | `fundamentals.py::simple_growth` | `test_fundamentals.py::TestGrowth` | ✅ |
| F-ANA-11 | Rendement actuariel d'une obligation | ANA-02 | `bond_pricing.py::yield_to_maturity` | `test_bond_pricing.py::TestYieldToMaturity` | ✅ |
| F-ANA-12 | Chiffres d'une période de bougies (clôture, extrêmes, variation simple) | UI-07, EXT-226 | `chart-data.ts::periodFiguresOf` | `chart-data.test.ts` (« periodFiguresOf ») | ✅ |
| F-MAC-01 | Indicateur macroéconomique : taux décimal et écart avec le chiffre précédent | UI-06, ANA-02 | `macro.py::rate_from_percent`, `MacroReading.change` ; interface `macro.ts::formatPointChange`, `macroTrend` | `test_macro.py`, `macro.test.ts` | ✅ |
| F-MAC-02 | Écart de taux entre deux zones (taux directeur, inflation) | ANA-02 | `fundamentals_service.py::_differential` ; interface `fundamentals.ts::currencyTakeaway` | `test_fundamentals_integration.py::test_a_currency_pair_compares_the_two_zones`, `fundamentals.test.ts` | ✅ |
| F-TRD-01 | Taux de change : paire directe, inverse ou croisée par le dollar | TRD-04 | `core-api market/domain/CurrencyCrossing.java#rate` | `CurrencyCrossingTest` | ✅ |
| F-TRD-02 | Valeur totale et gain depuis le début | TRD-04, UI-03 | `core-api portfolio/application/PortfolioSummary.java` ; interface `performance.ts::profitRatio`, `cashShare` | `PortfolioApiIntegrationTest`, `PortfolioPage.test.tsx` | ✅ |
| F-TRD-03 | Arrondi d'un montant aux décimales de sa devise | TRD-04 | `core-api portfolio/domain/ReferenceCurrency.java#round` ; interface `currencies.ts::MINOR_UNITS` | `ReferenceCurrencyTest`, `PortfolioApiIntegrationTest#amountsKeepTheDecimalsOfTheirCurrency` | ✅ |
| F-TRD-04 | Prix acheteur et vendeur : la fourchette | TRD-02 | `libs/execution-model costs.py::bid_and_ask` | `test_costs.py::test_the_spread_is_split_on_both_sides_of_the_last_price` | ✅ |
| F-TRD-05 | Glissement : impact de la taille en racine carrée | TRD-02 | `costs.py::market_impact`, `daily_volatility`, `round_to_tick_against_trader` | `test_costs.py`, `test_execution.py::TestMarketOrders` | ✅ |
| F-TRD-06 | Frais de courtage | TRD-02 | `costs.py::commission` | `test_costs.py::test_the_commission_is_a_share_of_the_amount` | ✅ |
| F-TRD-07 | Exécution partielle, limite et déclenchement d'un stop | TRD-01, TRD-02 | `costs.py::fillable_quantity` ; `execution.py::simulate_execution`, `is_stop_reached` | `test_execution.py::TestLimitOrders`, `TestStopOrders`, propriété `hypothesis` | ✅ |
| F-TRD-08 | Prix moyen pondéré d'une position | UI-04, TRD-03 | `core-api portfolio/domain/Position.java#apply` | `PositionTest$ALongPosition#twoBuysAverageThePriceAndAddTheirCostWithFees` | ✅ |
| F-TRD-09 | Base de coût et P&L réalisé (quantités signées) | UI-04, TRD-03, TRD-04 | `Position.java#apply` ; conversion `PortfolioLedgerService` | `PositionTest`, `OrderApiIntegrationTest#theProfitOfARoundTripIncludesTheCurrencyEffect` | ✅ |
| F-TRD-10 | Répartition par classe d'actifs et par devise d'exposition | UI-03 | `core-api portfolio/application/PortfolioValuation.java#allocate`, `#exposureCurrency` | `PositionsApiIntegrationTest#theAllocationSplitsTheValueByAssetClassAndByCurrency`, `#aPortfolioWithoutPositionIsAllCash` | ✅ |
| F-TRD-11 | P&L latent d'une position, en montant et en pourcentage | UI-04 | `PortfolioValuation.java#value` ; `PositionView.java#unrealizedPnlRatio` | `PositionsApiIntegrationTest#anOpenPositionShowsItsLastPriceAndItsUnrealizedResultInPercent`, `OrderApiIntegrationTest#theOpenPositionIsValuedAtTheLastPriceConverted` | ✅ |
| F-TRD-12 | Stop-loss, take-profit et stop suiveur : seuils et déclenchement | RSK-03, TRD-03, UI-04 | `core-api trading/domain/Protection.java#observe`, `#trailingStopPrice` ; `ProtectionLevels.java#check` | `ProtectionTest`, `ProtectionsIntegrationTest` | ✅ |
| F-TRD-13 | Ordres d'un rééquilibrage | IA-PRD-02 | `core-api trading/domain/RebalancePlanner.java`, `trading/application/RebalanceService.java` | `RebalancePlannerTest`, `RebalanceApiIntegrationTest` | ✅ |
| F-TRD-14 | Carnet d'ordres implicite du modèle d'exécution | EXT-75 | `libs/execution-model order_book.py::implied_book` ; `market-engine order_book_service.py` | `test_order_book.py`, `test_order_book_integration.py` | ✅ |
| F-TRD-15 | Résultat d'un ordre : réalisé (vente) ou latent (achat) | EXT-76 | `core-api trading/domain/OrderResult.java#of` ; `OrderAnalysisService` | `OrderResultTest`, `OrderApiIntegrationTest#anOrderIsExplainedWithItsReasonItsResultAndItsPosition` | ✅ |
| F-RSK-01 | Simulation historique du portefeuille d'aujourd'hui, rendements, volatilité annualisée | RSK-02, UI-08 | `market-engine domain/portfolio_history.py` ; `risk_metrics.py::simple_returns`, `period_return`, `annualized_volatility` | `test_portfolio_history.py`, `test_risk_metrics.py::TestReturnsAndVolatility`, `test_risk_integration.py` | ✅ |
| F-RSK-02 | VaR et Expected Shortfall historiques | RSK-02, UI-08 | `value_at_risk.py::tail_size`, `historical_loss` | `test_value_at_risk.py::TestTail`, `TestHistorical`, `test_risk_integration.py::test_the_three_var_methods_with_95_percent_and_one_day` | ✅ |
| F-RSK-03 | VaR et Expected Shortfall paramétriques (loi normale) | RSK-02 | `value_at_risk.py::parametric_loss` | `test_value_at_risk.py::TestParametric` | ✅ |
| F-RSK-04 | VaR et Expected Shortfall Monte Carlo (Cholesky, graine fixe) | RSK-02 | `value_at_risk.py::monte_carlo_loss`, `covariance_factor` | `test_value_at_risk.py::TestMonteCarlo` | ✅ |
| F-RSK-05 | Ratios de Sharpe et de Sortino | RSK-02, UI-08 | `risk_metrics.py::sharpe_ratio`, `sortino_ratio`, `downside_deviation` | `test_risk_metrics.py::TestRiskAdjustedReturns` | ✅ |
| F-RSK-06 | Drawdown maximal | RSK-02, UI-08 | `risk_metrics.py::max_drawdown` | `test_risk_metrics.py::TestDrawdown`, `test_risk_integration.py` | ✅ |
| F-RSK-07 | Bêta face à l'indice de référence | RSK-02 | `risk_metrics.py::beta` ; indice `risk_service.py::BENCHMARK_OF_CURRENCY` | `test_risk_metrics.py::TestBeta`, `test_risk_integration.py` | ✅ |
| F-RSK-08 | Exposition et concentration (indice de Herfindahl-Hirschman) | RSK-02, UI-08 | `risk_metrics.py::herfindahl_index` ; `risk_service.py::_exposure` | `test_risk_metrics.py::TestConcentration` (propriété `hypothesis`), `test_risk_integration.py` | ✅ |
| F-RSK-09 | Matrice de corrélation des rendements | RSK-02 | `risk_metrics.py::correlation_matrix` ; interface `risk.ts::correlationMatrix` | `test_risk_metrics.py::TestCorrelation`, `risk.test.ts` | ✅ |
| F-RSK-10 | Duration de Macaulay, duration modifiée, DV01 et choc de taux | RSK-02 | `bond_pricing.py::macaulay_duration`, `modified_duration` ; `risk_service.py::_bond_risk` | `test_bond_pricing.py::TestDuration`, `test_risk_integration.py::test_a_bond_shows_its_duration_and_rate_sensitivity` | ✅ |
| F-RSK-11 | Feu de risque d'un ordre : parts avant et après, limites à deux seuils (avertissement, blocage), score 0-100 | RSK-01, RSK-03 | `core-api risk/domain/Composition.java#after`, `PreTradeEvaluation.java#evaluate`, `LimitLevels.java`, `LimitUsage.java` | `LimitLevelsTest`, `PreTradeEvaluationTest`, `RiskLimitsApiIntegrationTest` | ✅ |
| F-RSK-12 | Score de diversification : positions, classes d'actifs, corrélations | RSK-03 | `market-engine domain/diversification.py` ; conseils `core-api risk/domain/DiversificationAdvice.java` | `test_diversification.py`, `DiversificationAdviceTest`, `test_risk_integration.py` | ✅ |
| F-RSK-13 | VaR paramétrique d'une position et feu de risque de la démonstration publique | RSK-01, RSK-02 | `core-api risk/domain/RiskPreview.java` (feu : F-RSK-11) | `RiskPreviewTest`, `RiskPreviewApiIntegrationTest` | ✅ |
| F-RSK-14 | Répartition par instrument, classe, secteur, zone et devise | EXT-143 | `market-engine allocation.py`, `geographic_zones.py` | `test_allocation.py` | ✅ |
| F-RSK-15 | Ratio de diversification | EXT-143 | `market-engine allocation.py` | `test_allocation.py` | ✅ |
| F-RSK-16 | Corrélations principales, règles de secteur et de zone avant l'ordre | EXT-143, EXT-144 | `allocation.py`, `PreTradeCheckService.java`, `PreTradeEvaluation.java` | `test_allocation.py`, `DiversificationRulesTest` | ✅ |
| F-ADM-01 | Performance d'un client, tous portefeuilles en dollars | ADM-09 | `core-api admin/domain/ClientPerformance.java#of`, `ClientPortfolio#returnRatio` | `ClientPerformanceTest`, `ClientPerformanceApiIntegrationTest` | ✅ |
| F-ADM-02 | Aperçu de l'effet d'un paramètre de modèle de prix | ADM-06 | `apps/web/src/features/admin/utils/parameter-effects.ts::parameterEffect` | `parameter-effects.test.ts` | ✅ |
| F-ADM-03 | Coût d'un ordre égal à 1 % du volume quotidien | ADM-06, TRD-02 | `parameter-effects.ts::typicalOrderCost` | `parameter-effects.test.ts` | ✅ |
| F-ADM-04 | Durée d'une séance de New York rejouée | ADM-06 | `parameter-effects.ts::replayedSessionSeconds` | `parameter-effects.test.ts` | ✅ |
| F-EDU-01 | Achat au marché dans un carnet d'ordres | FOR-01 | `diagram-formulas.ts::marketBuyFill` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-02 | Rendement total d'une action | FOR-02 | `diagram-formulas.ts::totalReturn` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-03 | Prix d'une obligation à coupon annuel | FOR-02, FOR-01 | `diagram-formulas.ts::bondPrice` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-04 | Exposition à une matière première | FOR-02 | `diagram-formulas.ts::commodityExposure` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-05 | Valeur d'un montant en devise étrangère | FOR-02 | `diagram-formulas.ts::currencyValue` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-06 | Fourchette et coût d'un aller-retour | FOR-01 | `diagram-formulas.ts::spreadCost` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-07 | Exécution immédiate d'un ordre à cours limité | FOR-01 | `diagram-formulas.ts::limitOrderStatus` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-08 | Gain réalisé et gain latent d'une position | FOR-01 | `diagram-formulas.ts::positionPnl` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-09 | Variation typique d'une séance | FOR-01 | `diagram-formulas.ts::dailyRange` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-10 | Seuils d'un stop-loss et d'un take-profit | FOR-01, RSK-03 | `diagram-formulas.ts::protectionLevels` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-11 | Volatilité d'un portefeuille de deux actifs | FOR-01 | `diagram-formulas.ts::twoAssetVolatility` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-12 | Coût d'un ordre et d'une année d'ordres | FOR-01, TRD-02 | `diagram-formulas.ts::tradingCosts` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-13 | Parties d'une bougie | FOR-01 | `diagram-formulas.ts::candleParts` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-14 | Moyenne mobile simple d'illustration | FOR-01 | `diagram-formulas.ts::simpleMovingAverage` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-15 | RSI à partir des moyennes de hausse et de baisse | FOR-01 | `diagram-formulas.ts::relativeStrengthIndex` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-16 | VaR et Expected Shortfall paramétriques à 1 jour | FOR-01, RSK-02 | `diagram-formulas.ts::parametricValueAtRisk` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-17 | Ratio de Sharpe d'illustration | FOR-01 | `diagram-formulas.ts::sharpeRatio` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-18 | Rendement après coûts d'une stratégie active | FOR-01, ANA-05 | `diagram-formulas.ts::netReturnAfterCosts` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-19 | Gain d'une option achetée à l'échéance | FOR-04 | `diagram-formulas.ts::optionPayoff` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-20 | Gain d'une stratégie d'options à l'échéance | FOR-04 | `diagram-formulas.ts::strategyPayoff` | `diagram-formulas.test.ts` | ✅ |
| F-EDU-21 | Résultat d'une exposition couverte | FOR-04 | `diagram-formulas.ts::hedgedResult` | `diagram-formulas.test.ts` | ✅ |
| F-STR-01 | Momentum | ANA-04 | `backtest/rules.py::momentum` | `test_rules.py`, `test_look_ahead.py` | ✅ |
| F-STR-02 | Rendement annualisé composé | ANA-05 | `backtest/metrics.py::annualized_return` | `test_hand_calculated.py` | ✅ |
| F-STR-03 | Backtest journalier sans biais d'anticipation | ANA-03, ANA-04, ANA-05 | `backtest/engine.py::run_strategy`, `past.py::PastSeries` | `test_hand_calculated.py`, `test_look_ahead.py`, `test_backtests_integration.py` | ✅ |
| F-STR-04 | Courbe en base 100 (comparaison de backtests) | UI-09, ANA-05 | `apps/web features/my-analyses/utils/comparison.ts::baseHundredCurves` | `comparison.test.ts` | ✅ |
| F-STR-05 | Ratio de couverture de variance minimale | FOR-04 | `market-engine/app/domain/hedging.py::estimate_hedge`, `hedge_units` | `test_hedging.py`, `test_hedge_lab_integration.py` | ✅ |
| F-STR-06 | Efficacité d'une couverture vérifiée hors échantillon | FOR-04 | `hedging.py::verify_hedge`, `split_sessions` | `test_hedging.py`, `test_hedge_lab_integration.py` | ✅ |
| F-STR-07 | Modèle d'une paire et écart réduit | FOR-04 | `market-engine/app/domain/pairs/model.py::estimate_pair`, `PairModel.z_score` | `test_pairs.py` | ✅ |
| F-STR-08 | Backtest de trading de paires | FOR-04, ANA-03, UI-09 | `pairs/engine.py::run_pairs`, `run_reference`, `services/pairs_backtest_service.py` | `test_pairs.py`, `test_pairs_backtests_integration.py` | ✅ |
| F-STR-09 | Positions refermées au coût moyen | EXT-34, EXT-237 | `backtest/explanation.py::round_trips` | `test_explanation.py`, `test_performance.py` | ✅ |
| F-STR-10 | Variation mensuelle de la valeur | EXT-34, EXT-237 | `backtest/explanation.py::monthly_changes`, `performance.py::measure_performance` | `test_explanation.py`, `test_performance.py` | ✅ |
| F-STR-11 | Plus forte baisse : sommet, creux, reprise | EXT-34 | `backtest/explanation.py::deepest_drawdown` | `test_explanation.py` | ✅ |
| F-STR-12 | Conclusion du rapport expliqué | EXT-34 | `backtest/explanation.py::conclusion_of` | `test_explanation.py`, `test_backtest_report.py` | ✅ |
| F-STR-13 | Positions refermées : taux de réussite, gains et pertes moyens, facteur de profit | EXT-237 | `backtest/performance.py::position_statistics` | `test_performance.py`, `test_backtests_integration.py` | ✅ |
| F-STR-14 | Série de drawdown | EXT-237 | `backtest/performance.py::drawdown_series` | `test_performance.py`, `test_backtests_integration.py` | ✅ |
| F-SCN-01 | Cours d'un scénario (phases, bruit centré) | FOR-05 | `market-engine/app/domain/scenarios/paths.py::generate_closes` | `test_scenarios.py` | ✅ |
| F-SCN-02 | Partie de scénario (ordres, coûts selon la liquidité) | FOR-05 | `scenarios/game.py` (`advance`, `phase_costs`) | `test_scenarios.py`, `test_scenarios_integration.py` | ✅ |
| F-SCN-03 | Débriefing (investisseur passif, objectif) | FOR-05 | `scenarios/debrief.py::debrief_of` | `test_scenarios.py`, `test_scenarios_integration.py` | ✅ |
| F-OPT-01 | Prix de Black-Scholes d'un call et d'un put européens | FOR-04 | `market-engine/app/domain/options/black_scholes.py::option_price`, `d1_d2` | `test_black_scholes.py` | ✅ |
| F-OPT-02 | Sensibilités d'une option (grecques) | FOR-04 | `black_scholes.py::option_greeks` | `test_black_scholes.py` | ✅ |
| F-OPT-03 | Volatilité historique et taux continu donnés au modèle | FOR-04 | `options/market_inputs.py::historical_volatility`, `continuous_rate` | `test_market_inputs.py`, `test_option_lab_integration.py` | ✅ |
| F-OPT-04 | Gain ou perte d'une stratégie d'options, seuils, extrêmes, couverture en delta | FOR-04 | `options/strategies.py`, `services/option_lab_service.py` | `test_strategies.py`, `test_option_lab_integration.py` | ✅ |
| F-OPT-05 | Capital garanti : obligation zéro-coupon et calls, participation | EXT-145 | `options/structured_products.py::capital_protected` | `test_structured_products.py` | ✅ |
| F-OPT-06 | Reverse convertible : prêt et put vendu, coupon | EXT-145 | `options/structured_products.py::reverse_convertible` | `test_structured_products.py` | ✅ |

---
| F-AI-01 | Cible et variables de la prédiction de tendance | IA-PRD-01 | `ai-service/app/domain/trend_features.py` | `test_trend_features.py` | ✅ |
| F-AI-02 | Validation walk-forward avec purge de l'horizon | IA-PRD-01, CLAUDE.md §10 (séries temporelles : jamais de mélange aléatoire) | `ai-service/app/domain/walk_forward.py`, `app/ml/trend_evaluation.py` | — | ✅ |
| F-AI-03 | Intervalle de prédiction et mesures hors échantillon | IA-PRD-01 (intervalle d'incertitude), CLAUDE.md §10 (référence d'abord) | `ai-service/app/domain/forecast_metrics.py` | — | ✅ |
| F-AI-04 | Modèles comparés, modèle retenu et prévision affichée | IA-PRD-01 (au moins 3 modèles dont une référence), ADR-028 D4 | `ai-service/app/ml/trend_models.py`, `app/ml/trend_evaluation.py` (`chosen`), `app/schemas/trend.py` (`direction_of`, conversion) | `test_hand_examples.py`, `test_trend_models.py`, `test_trend_schemas.py`, `test_trend_integration.py`) | ✅ |
| F-AI-05 | Explication locale (SHAP, LIME) et importance globale | XAI-INT-01 à 04, XAI-VIS-01 à 05 | `ai-service/app/ml/trend_explanations.py`, `app/domain/explanation_text.py` ; composant `ExplainCard` | `test_hand_examples.py`, `test_trend_models.py::test_contributions_add_up_to_the_prediction`, `test_global_importance_is_positive_and_named`, `test_the_sentence_names_the_two_strongest_pushes`, `ExplainCard.test.tsx` | ✅ |
| F-AI-06 | Régime de marché | IA-PRD-03 | `ai-service/app/domain/market_signals.py` | `test_market_signals.py` | ✅ |
| F-AI-07 | Z-score d'un rendement | IA-PRD-03 | `ai-service/app/domain/market_signals.py` | `test_market_signals.py` | ✅ |
| F-AI-08 | Anomalies par Isolation Forest | IA-PRD-03, XAI-INT | `ai-service/app/ml/anomaly_detection.py`, `ai-service/app/services/market_signal_service.py` | `test_anomaly_detection.py` | ✅ |
| F-AI-09 | Cibles du score des actifs | IA-PRD-04 | `ai-service/app/domain/asset_scores.py` | `test_asset_scores.py` | ✅ |
| F-AI-10 | Notes de risque et de performance attendue | IA-PRD-04, XAI-INT, ADM-07 | `ai-service/app/ml/asset_score_models.py`, `ai-service/app/services/asset_score_service.py` | `test_asset_score_models.py`, `test_asset_score_integration.py` | ✅ |
| F-AI-11 | Sentiment d'un titre, d'un actif, d'un jour | IA-SNT-01, ADM-07 | `ai-service/app/domain/sentiment.py`, `ai-service/app/ml/sentiment_models.py` | `test_sentiment.py`, `test_sentiment_models.py`, `test_sentiment_integration.py` | ✅ |
| F-AI-12 | Thème en hausse | IA-SNT-02 | `ai-service/app/domain/sentiment.py` (`rising_themes`) | `test_sentiment.py` | ✅ |
| F-AI-13 | Le sentiment comme variable, avec ou sans | IA-SNT-03, IA-PRD-01 | `ai-service/app/domain/sentiment.py` (`sentiment_before`), `ai-service/app/domain/trend_features.py` (`with_sentiment`), `ai-service/app/ml/trend_evaluation.py` (`compare_sentiment`) | `test_sentiment.py`, `test_trend_features.py`, `test_trend_models.py`, `test_trend_integration.py` | ✅ |
| F-AI-14 | Parité de risque | IA-PRD-02 | `ai-service/app/domain/portfolio_optimisation.py`, `ai-service/app/ml/portfolio_models.py` | `test_portfolio_optimisation.py`, `test_portfolio_recommendation_integration.py` | ✅ |
| F-AI-15 | Markowitz, rendements du modèle | IA-PRD-02 | `ai-service/app/domain/portfolio_optimisation.py` | `test_portfolio_optimisation.py` | ✅ |
| F-AI-16 | Test d'une répartition sur le passé | IA-PRD-02, CLAUDE.md §10 | `ai-service/app/domain/portfolio_optimisation.py` (`backtest`, `backtest_scores`) | `test_portfolio_optimisation.py` | ✅ |
| F-AI-17 | Récompense de l'agent de trading | IA-AGT-01 | `ai-service/app/domain/trading_agent.py` (`step_reward`) | `test_trading_agent.py`, `test_trading_environment.py` | ✅ |
| F-AI-18 | Mesures de performance de l'agent et de ses références | IA-AGT-04 | `ai-service/app/domain/trading_agent.py` (`performance_of`) | `test_trading_agent.py` | ✅ |
| F-AI-19 | Confiance et explication SHAP d'une décision de l'agent | IA-AGT-04, XAI-INT | `ai-service/app/ml/trading_agent.py` (`action_probabilities`, `DecisionExplainer`) | `test_trading_agent_model.py` | ✅ |
| F-AI-20 | Décomposition du changement de risque d'une proposition | IA-PRD-02, XAI-INT-03 | `ai-service/app/domain/portfolio_recommendation.py` (`risk_change_of`) | `test_portfolio_recommendation.py` | ✅ |
| F-AI-21 | Poids des mots d'un titre | XAI-00, IA-SNT-01 | `ai-service/app/ml/sentiment_explanations.py` (`explain_title`) | `test_sentiment_explanations.py` | ✅ |
| F-ST-01 | Indicateurs d'une banque | ST-MDL-01 | `risk-lab/app/domain/bank_panel.py` (`indicators_of`) | `test_bank_panel.py` | ✅ |
| F-ST-02 | Profil d'un groupe de banques | ST-BNK-01 | `bank_panel.py` | `test_bank_panel.py` | ✅ |
| F-ST-03 | Créances classées sous un scénario | ST-MDL-01 | `stress_chain.py` (`next_npl_ratio`), `reference_satellite.py` | `test_stress_chain.py`, `test_reference_satellite.py` | ✅ |
| F-ST-04 | Pertes de crédit | ST-MDL-03 | `stress_chain.py` (`credit_loss`) | `test_stress_chain.py` | ✅ |
| F-ST-05 | Pertes de marché | ST-MDL-03 | `stress_chain.py` (`market_loss`) | `test_stress_chain.py` | ✅ |
| F-ST-06 | Marge sous un choc de taux | ST-BNK-03 | `stress_chain.py` (`_margin_change`) | `test_stress_chain.py` | ✅ |
| F-ST-07 | Partage des pertes | ST-BNK-03 | `stress_chain.py` (`shared_loss`) | `test_stress_chain.py` | ✅ |
| F-ST-08 | Liquidité | ST-MDL-01 | `stress_chain.py` (`_outflows`) | `test_stress_chain.py` | ✅ |
| F-ST-09 | Zones de vulnérabilité | ST-MDL-04 | `stress_outcome.py` (`zone_of`) | `test_stress_outcome.py` | ✅ |
| F-ST-10 | Besoin en capital | ST-MDL-05 | `stress_outcome.py` (`capital_need`) | `test_stress_outcome.py` | ✅ |
| F-ST-11 | Score de résilience | ST-MDL-05 | `stress_outcome.py` (`resilience_score`) | `test_stress_outcome.py` | ✅ |
| F-ST-12 | Plausibilité d'un scénario | ST-SCN-11 | `scenario_plausibility.py` | `test_scenario_plausibility.py` | ✅ |
| F-ST-13 | Monte Carlo | ST-SCN-02 | `scenario_generation.py` (`monte_carlo`) | `test_scenario_generation.py` | ✅ |
| F-ST-14 | Stress test inversé | ST-SCN-02 | `scenario_generation.py` (`reverse_stress_test`) | `test_scenario_generation.py` | ✅ |
| F-ST-15 | Comparaison des modèles sur une crise | ST-MDL-07 | `stress_models.py` | `test_stress_models.py` | ✅ |
| F-ST-16 | Valeur de Shapley exacte | XAI-ST-02, ST-MDL-02 | `stress_attribution.py` (`shapley_values`, `shock_contributions`) | `test_stress_attribution.py` |
| F-ST-17 | Écart entre deux banques | XAI-ST-03, 05, 06 | `stress_attribution.py` (`gap_contributions`, `scaled_to`) | `test_stress_attribution.py` |
| F-ST-18 | Pertes par canal | XAI-ST-04 | `stress_attribution.py` (`loss_channels`) | `test_stress_attribution.py` |
| F-ST-19 | Niveaux de sévérité | EXT-135 | `stress_severity.py` | `test_stress_severity.py` | ✅ |
| F-ST-20 | Point de rupture | EXT-139 | `stress_breaking_point.py` | `test_stress_professional.py` | ✅ |
| F-ST-21 | Sensibilité en tornade | EXT-139 | `stress_sensitivity.py` | `test_stress_professional.py` | ✅ |
| F-ST-22 | Risque de crédit de Vasicek | EXT-140 | `credit_vasicek.py` | `test_stress_professional.py` | ✅ |
| F-ST-23 | Comparaison aux pairs publiés | EXT-141 | `supervisory_results.py` | `test_stress_professional.py` | ✅ |
| F-ST-24 | Liquidité sous stress (LCR, crédits / dépôts) | EXT-140 | `liquidity_stress.py` | `test_stress_professional.py` | ✅ |
| F-ST-25 | Ruée sur les dépôts et vente forcée de titres | EXT-165 | `stress_chain.py` | `test_stress_chain.py` (`TestNewShocksByHand`) | ✅ |
| F-ST-26 | Charges d'exploitation suivant l'inflation | EXT-165 | `stress_chain.py` | `test_stress_chain.py` (`TestNewShocksByHand`) | ✅ |
| F-ST-27 | Crise rejouée sur les séries publiées d'un pays | EXT-163 | `world_crises.py` | `test_world_crises.py` | ✅ |
| F-ST-28 | Variables liées : estimation et déduction | EXT-166, EXT-167 | `ml/variable_links.py` (`ols`), `domain/variable_links.py` (`derive`) | `test_variable_links.py` | ✅ |
| F-ST-29 | Part de la baisse de solvabilité qu'explique un choc | EXT-170 | `stress_attribution.py` (`with_shares`) | `test_stress_attribution.py` | ✅ |
| F-ST-30 | Profil de stress d'une banque cotée : lu, calculé, estimé | EXT-171 | `listed_banks.py` (`listed_profile`) | `test_listed_banks.py` | ✅ |
| F-ST-31 | Banque de l'EBA sous le scénario de l'ESRB, écart à l'EBA, corrélation des rangs | EXT-172, EXT-173 | `eba_banks.py` (`eba_profile`, `spearman`), `build_eba_panel.py` (`_cumulative_gap`) | `test_eba_banks.py` | ✅ |
| F-ST-32 | Canaux de perte tirés des expositions publiées ; recalage à poids positifs, validé hors échantillon | EXT-173 | `eba_channels.py` (`exposure_channels`), `ml/eba_recalibration.py` (`recalibrate`) | `test_eba_channels.py`, `test_eba_recalibration.py` | ✅ |
| F-ACT-01 | Fréquence, coût moyen, prime pure d'un portefeuille | ACT-01 | `insurance_data.py` (`summary_of`) | `test_insurance_data.py` |
| F-ACT-02 | Prime pure d'un contrat | ACT-01 | `pricing_models.py` (`predict_premium`) | `test_pricing_models.py` |
| F-ACT-03 | Part couverte : franchise et plafond | ACT-00, ACT-01 | `pricing.py` (`coverage_factor`) | `test_pricing.py` |
| F-ACT-04 | Prime commerciale | ACT-01 | `pricing.py` (`commercial_premium`) | `test_pricing.py` |
| F-ACT-05 | Courbe de Lorenz et indice de Gini | ACT-01 | `pricing.py` (`lorenz_curve`) | `test_pricing.py` |
| F-ACT-06 | Incertitude d'un tarif | ACT-01 | `pricing.py` (`relative_spread`) | `test_pricing.py` |
| F-ACT-07 | Part de chaque variable, en euros | ACT-01, XAI-00 | `pricing_models.py` (`explain_contract`) | `test_pricing_models.py` |
| F-ACT-08 | Marge et ratio sinistres sur primes | ACT-02 | `margins.py` (`MarginLine`, `paid_claims`) | `test_margins.py` |
| F-ACT-09 | Probabilité de sinistre et calibration | ACT-03 | `claim_models.py` | `test_claim_models.py` |
| F-ACT-10 | Chain-Ladder | ACT-04 | `reserving.py` (`chain_ladder`) | `test_reserving.py` |
| F-ACT-11 | Erreur de Mack | ACT-04 | `ml/reserving.py` (`mack_errors`) | `test_pricing_integration.py` |
| F-ACT-12 | Bornhuetter-Ferguson | ACT-04 | `reserving.py` (`bornhuetter_ferguson`) | `test_reserving.py` |
| F-ACT-13 | Coût payé d'un sinistre, loi lognormale | ACT-00 | `ruin.py` (`expected_paid_cost`) | `test_ruin.py` |
| F-ACT-14 | Charge annuelle de sinistres | ACT-00 | `ruin.py` (`simulate_claims`) | `test_ruin.py` |
| F-ACT-15 | Probabilité de ruine et intervalle de Wilson | ACT-00 | `ruin.py` (`ruin_result`, `wilson_interval`) | `test_ruin.py` |
| F-EXT-01 | Ratio de Sharpe dégonflé | EXT-14 | `market-engine/app/domain/backtest/robustness.py::deflated_sharpe`, `expected_maximum_sharpe` | `test_robustness.py` | ✅ |
| F-EXT-02 | Avertissement de surapprentissage | EXT-14 | `backtest/robustness.py::overfit_warning`, `split_index` | `test_robustness.py` | ✅ |
| F-EXT-03 | Bootstrap par blocs | EXT-15 | `backtest/robustness.py::resampled_bars` | `test_robustness.py` | ✅ |
| F-EXT-04 | Chiffres d'une position fermée | EXT-03 | `core-api` `portfolio/application/ClosedPositionsService.java`, `web` `portfolios/utils/debrief.ts` | `DebriefIntegrationTest`, `debrief.test.ts` | ✅ |
| F-EXT-05 | Sur-trading | EXT-03 | `core-api` `trading/domain/TradingHabits.java` | `TradingHabitsTest` | ✅ |
| F-EXT-06 | Effet de disposition | EXT-03 | `trading/domain/TradingHabits.java` | `TradingHabitsTest` | ✅ |
| F-EXT-07 | Absence de stop-loss | EXT-03 | `trading/domain/TradingHabits.java` | `TradingHabitsTest` | ✅ |
| F-EXT-08 | Compte d'une stratégie en direct, écart au backtest | EXT-16 | `core-api` `trading/domain/LiveLedger.java` | `LiveLedgerTest`, `LiveStrategyIntegrationTest` | ✅ |
| F-EXT-09 | Classement du duel | EXT-02 | `ai-service/app/domain/scenario_duel.py` | `test_scenario_duel_domain.py` | ✅ |
| F-EXT-10 | Filtre de conformité islamique | EXT-05 | `market-engine/app/domain/islamic_screening.py` | `test_islamic_screening.py`, `test_islamic_balance.py` | ✅ |
| F-EXT-11 | Taux zéro-coupon de Vasicek | EXT-06 | `market-engine/app/domain/curve_lab.py` | `test_curve_lab.py` | ✅ |
| F-EXT-12 | Rapprochement de l'assistant | EXT-09 | `core-api` `learning/domain/GlossaryAssistant.java` | `GlossaryAssistantTest` | ✅ |
| F-EXT-13 | Calibration du GBM | EXT-35 | `backtest/uncertainty.py::calibrate_gbm` | `test_uncertainty.py` | ✅ |
| F-EXT-14 | Calibration de Merton à sauts | EXT-35 | `backtest/uncertainty.py::calibrate_merton` | `test_uncertainty.py` | ✅ |
| F-EXT-15 | Sous-périodes (walk-forward) | EXT-35 | `backtest/uncertainty.py::walk_forward_windows` | `test_uncertainty.py` | ✅ |
| F-EXT-16 | Probabilité de perte, moyenne des 5 % pires | EXT-35 | `backtest/uncertainty.py::loss_probability`, `worst_share_average` | `test_uncertainty.py` | ✅ |
| F-EXT-17 | Verdict « robuste » ou « fragile » | EXT-35 | `backtest/uncertainty.py::verdict_of` | `test_uncertainty.py`, `test_strategy_studies_integration.py` | ✅ |
| F-EXT-19 | La note d'un devoir sur 20 | EXT-244 | `core-api learning/domain/HomeworkGrade.java#of` | `HomeworkGradeTest`, `Homework.test.tsx` | ✅ |
| F-EXT-18 | La classe en un coup d'œil : apprenants actifs, progression moyenne d'un parcours, apprenants en difficulté | EXT-126 | `core-api learning/domain/ClassroomOverview.java#of` | `ClassroomOverviewTest`, `ClassroomOverviewIntegrationTest` | ✅ |
| F-GAM-01 | Un niveau réussi | EXT-40 | `market-engine/app/domain/game_room.py::outcome_of`, `unlocked_levels` | `test_game_room.py`, `test_game_room_integration.py` | ✅ |
| F-GAM-02 | Score d'un niveau, score cumulé | EXT-40 | `game_room.py::level_score`, `total_score` | `test_game_room.py` | ✅ |
| F-GAM-03 | Rapport de fin de niveau | EXT-41 | `game_room.py::level_report` | `test_game_room.py` | ✅ |
| F-GAM-04 | Classement de la Salle des jeux | EXT-40 | `core-api` `challenges/domain/GameRoomRanking.java` | `GameRoomRankingTest`, `GameRoomLeaderboardIntegrationTest` | ✅ |
| F-GAM-05 | Ce que projettent les modèles | EXT-39 | `market-engine/app/domain/game_tools.py::project`, `fit_mean_reversion` | `test_game_tools.py` | ✅ |
| F-GAM-06 | Ce que décident les stratégies | EXT-39 | `game_tools.py::strategy_advice` | `test_game_tools.py` | ✅ |
| F-GAM-07 | Ce que choisit l'agent (Q-learning) | EXT-39 | `game_tools.py::train_agent` | `test_game_tools.py` | ✅ |
| F-GAM-08 | Durée choisie d'une partie : séances et rythme de l'horloge | EXT-153 | `market-engine/app/domain/game_session.py::sessions_for`, `seconds_per_session` | `test_game_session.py`, `test_game_room_integration.py` | ✅ |
| F-GAM-09 | Niveau de départ donné par le test | EXT-249 | `market-engine/app/domain/placement.py::start_chapter_of`, `start_level_of` | `test_placement.py`, `test_placement_integration.py` | ✅ |

## Marché (F-MKT)

Modèles du mode Simulé (ADR-007 D5). Les tirages aléatoires sont des paramètres des fonctions : chaque exemple ci-dessous est reproduit tel quel par un test. Indicateurs techniques (SMA, EMA, RSI, MACD, Bollinger, ATR) : tranche 4.

### F-MKT-01 — Mouvement brownien géométrique (GBM)

- **Exigences :** UI-06 (prix simulés), ADM-06 (dérive et volatilité réglables). Devises ; base des actions.
- **Définition** (solution exacte sur un pas) :

  $$ S_{t+\Delta t} = S_t \cdot \exp\!\left(\left(\mu - \tfrac{\sigma^2}{2}\right)\Delta t + \sigma\sqrt{\Delta t}\,Z\right), \quad Z \sim \mathcal{N}(0,1) $$

- **Variables :**

  | Symbole | Signification | Unité | Domaine |
  |---|---|---|---|
  | $S_t$ | prix | devise de cotation | $> 0$ |
  | $\mu$ | rendement annuel moyen (dérive) | an⁻¹ | réel |
  | $\sigma$ | volatilité annuelle | an⁻½ | $\ge 0$ |
  | $\Delta t$ | durée du pas, en années de séance (F-MKT-07) | an | $> 0$ |

- **Hypothèses et limites :** rendements log-normaux, volatilité constante, pas de sauts (voir F-MKT-02). Le prix reste toujours positif (vérifié par un test de propriétés).
- **Source :** J. Hull, *Options, Futures and Other Derivatives*, 10ᵉ éd., chap. 14 ; P. Glasserman, *Monte Carlo Methods in Financial Engineering*, 2003, §3.2.
- **Exemple calculé à la main :** $S = 100$, $\mu = 5\,\%$, $\sigma = 20\,\%$.
  - $\Delta t = 1$, $Z = 0$ : $100 \cdot e^{0{,}05 - 0{,}02} = 100 \cdot e^{0{,}03} = $ **103,045 453**
  - $\Delta t = 1$, $Z = 1$ : $100 \cdot e^{0{,}03 + 0{,}2} = $ **125,860 000**
  - $\Delta t = 0{,}25$, $Z = -1$ : $100 \cdot e^{0{,}0075 - 0{,}1} = 100 \cdot e^{-0{,}0925} = $ **91,164 92**
- **Implémentation :** `services/market-engine/app/domain/price_models.py::gbm_step` ; trajectoire de démonstration de la page d'accueil (ADR-015), avec la dérive et la volatilité du modèle de Coca-Cola, en base 100 : `app/services/public_demo_service.py::price_path`
- **Test :** `tests/domain/test_price_models.py::TestGeometricBrownianMotion` ; `test_public_demo_integration.py::test_the_price_path_uses_the_drift_and_volatility_of_the_reference_model` (premier pas : graine 0, $Z = 0{,}12573022$, $\mu = 6\,\%$, $\sigma = 19\,\%$ : $100 \times \exp(0{,}00167132) = $ **100,1673**)
- **Affichage :** prix en direct (badge « Simulé ») ; chapitre 01 « Le prix » de la page d'accueil.

### F-MKT-02 — Diffusion à sauts de Merton

- **Exigences :** UI-06, ADM-06 (fréquence et taille des sauts). Actions : krachs et annonces.
- **Définition :**

  $$ S_{t+\Delta t} = S_t \cdot \exp\!\left(\left(\mu - \tfrac{\sigma^2}{2} - \lambda\kappa\right)\Delta t + \sigma\sqrt{\Delta t}\,Z + \sum_{i=1}^{N} J_i\right) $$

  $$ N \sim \text{Poisson}(\lambda \Delta t), \quad J_i \sim \mathcal{N}(\mu_J, \sigma_J^2), \quad \kappa = E[e^{J} - 1] = e^{\mu_J + \sigma_J^2/2} - 1 $$

- **Variables :** celles de F-MKT-01, plus $\lambda$ (nombre moyen de sauts par an), $\mu_J$ et $\sigma_J$ (moyenne et écart-type de la taille d'un saut, en log).
- **Hypothèses et limites :** le terme $-\lambda\kappa$ (compensateur) retire l'effet moyen des sauts de la dérive : le rendement moyen reste $\mu$. Sans saut ($\lambda = 0$), c'est un GBM (vérifié par un test).
- **Source :** R. C. Merton, « Option pricing when underlying stock returns are discontinuous », *Journal of Financial Economics* 3, 1976, p. 125-144.
- **Exemple calculé à la main :** $S = 100$, $\mu = 5\,\%$, $\sigma = 20\,\%$, $\lambda = 1$, $\mu_J = -3\,\%$, $\sigma_J = 5\,\%$, $\Delta t = 1$, $Z = 0$.
  - $\kappa = e^{-0{,}03 + 0{,}00125} - 1 = e^{-0{,}02875} - 1 = 0{,}971\,659\,35 - 1 = $ **−0,028 340 65**
  - sans saut : $100 \cdot e^{0{,}03 + 0{,}028\,340\,65} = 100 \cdot e^{0{,}058\,340\,65} = $ **106,007 6**
  - avec un saut $J = -0{,}10$ : $106{,}007\,6 \cdot e^{-0{,}1} = $ **95,919 6**
- **Implémentation :** `price_models.py::merton_step`, `merton_jump_compensator`
- **Test :** `test_price_models.py::TestMertonJumpDiffusion`

### F-MKT-03 — Ornstein-Uhlenbeck / Vasicek (pas exact)

- **Exigences :** UI-06, ADM-06. Taux (facteurs de la courbe, F-MKT-04) et matières premières (logarithme du prix, modèle de Schwartz à un facteur).
- **Définition :**

  $$ X_{t+\Delta t} = \theta + (X_t - \theta)\,e^{-\kappa\Delta t} + \sigma\sqrt{\frac{1 - e^{-2\kappa\Delta t}}{2\kappa}}\;Z $$

- **Variables :**

  | Symbole | Signification | Unité | Domaine |
  |---|---|---|---|
  | $X_t$ | valeur (taux, ou $\ln$ du prix) | — | réel |
  | $\theta$ | moyenne de long terme | — | réel |
  | $\kappa$ | vitesse de retour (demi-vie $\ln 2 / \kappa$) | an⁻¹ | $> 0$ |
  | $\sigma$ | volatilité | an⁻½ | $\ge 0$ |

- **Hypothèses et limites :** solution exacte (pas d'erreur de discrétisation, quel que soit le pas). Un taux peut devenir négatif (comme en zone euro de 2014 à 2022). Pour une matière première, on applique la formule à $X = \ln S$ puis $S = e^{X}$ : le prix reste positif.
- **Source :** O. Vasicek, « An equilibrium characterization of the term structure », *Journal of Financial Economics* 5, 1977, p. 177-188 ; E. Schwartz, « The Stochastic Behavior of Commodity Prices », *Journal of Finance* 52(3), 1997 ; Glasserman, 2003, §3.3.
- **Exemple calculé à la main :** $X = 5\,\%$, $\kappa = 0{,}5$, $\theta = 3\,\%$, $\sigma = 1\,\%$, $\Delta t = 1$.
  - $Z = 0$ : $0{,}03 + 0{,}02 \cdot e^{-0{,}5} = 0{,}03 + 0{,}02 \cdot 0{,}606\,531 = $ **0,042 130 6**
  - $Z = 1$ : on ajoute $0{,}01 \cdot \sqrt{(1 - e^{-1}) / 1} = 0{,}01 \cdot \sqrt{0{,}632\,121} = 0{,}007\,950\,6$, d'où **0,050 081 2**
- **Implémentation :** `price_models.py::ornstein_uhlenbeck_step` ; matières premières : `market_simulator.py::MarketSimulator._move` ; courbes : `MarketSimulator._move_curves`
- **Test :** `test_price_models.py::TestOrnsteinUhlenbeck` (dont : sans volatilité, la valeur se rapproche toujours de $\theta$)

### F-MKT-04 — Courbe de Nelson-Siegel et son ajustement

- **Exigences :** UI-06 (prix des obligations), EXT-06 (laboratoire de courbe, Phase 11).
- **Définition :** taux zéro-coupon de maturité $m$ (années) :

  $$ y(m) = \beta_0 + \beta_1\,\frac{1 - e^{-m/\tau}}{m/\tau} + \beta_2\left(\frac{1 - e^{-m/\tau}}{m/\tau} - e^{-m/\tau}\right), \qquad y(0) = \beta_0 + \beta_1 $$

  **Ajustement** sur des taux observés : à $\tau$ fixé, le modèle est linéaire en $\beta$ (moindres carrés ordinaires) ; on retient le $\tau$ de la grille 0,1 → 10 ans (pas de 0,05) dont l'erreur quadratique est la plus petite.

  **Historique** (import, ANA-03) : un seul $\tau$ pour tous les jours d'une devise, celui qui minimise $\sum_{\text{jours}} \sum_m (y_{\text{obs}} - y_{\text{NS}})^2$, chaque jour gardant ses propres $\beta$. Un $\tau$ ajusté sur un seul jour peut tomber au bord de la grille (10 ans pour la courbe euro du 26/10/2026) : $\beta_0$ devient alors mal défini, ses variations journalières sont du bruit (écart-type 8,2 pb au lieu de 3,8) et la corrélation des niveaux US et euro sort négative (−0,10) alors que les taux à 10 ans observés sont corrélés à +0,46. Avec le $\tau$ commun (2,05 ans), elle vaut +0,48.
- **Variables :** $\beta_0$ niveau (taux long), $\beta_1$ pente, $\beta_2$ courbure, $\tau$ échelle (années).
- **Hypothèses et limites :** 4 paramètres : écart de l'ordre de 10 points de base sur les courbes réelles du 26-27/10/2026. Les taux au pair du Trésor américain sont utilisés comme taux zéro (approximation, ADR-007 D5).
- **Source :** C. Nelson, A. Siegel, « Parsimonious Modeling of Yield Curves », *Journal of Business* 60(4), 1987, p. 473-489 ; F. Diebold, C. Li, « Forecasting the term structure of government bond yields », *Journal of Econometrics* 130, 2006 (facteurs dynamiques).
- **Exemple calculé à la main :** $\beta_0 = 5\,\%$, $\beta_1 = -2\,\%$, $\beta_2 = 1\,\%$, $\tau = 2$, $m = 2$ : $(1 - e^{-1})/1 = 0{,}632\,121$ ; $0{,}05 - 0{,}02 \cdot 0{,}632\,121 + 0{,}01 \cdot (0{,}632\,121 - 0{,}367\,879) = $ **0,040 000**. Ajustement : des taux générés avec (4,5 % ; −1,5 % ; 2 % ; 1,5) sont retrouvés à $10^{-6}$ près. $\tau$ commun : trois jours générés avec $\tau = 2{,}5$, dont un avec d'autres maturités, donnent exactement **2,5**.
- **Implémentation :** `price_models.py::nelson_siegel_yield`, `fit_nelson_siegel`, `fit_common_decay_time`
- **Test :** `test_price_models.py::TestNelsonSiegel`

### F-MKT-05 — Chocs corrélés par Cholesky

- **Exigences :** UI-06, ADM-06 (corrélations entre actifs).
- **Définition :** si $R$ est la matrice de corrélation (symétrique, diagonale de 1, définie positive), $R = L L^\top$ avec $L$ triangulaire inférieure, et

  $$ Z = L\,\varepsilon, \quad \varepsilon \sim \mathcal{N}(0, I) \;\Rightarrow\; \operatorname{Corr}(Z) = R $$

  Une matrice incohérente est **rétrécie** vers l'indépendance, $R' = (1 - a)\,R + a\,I$, avec $a$ augmenté par pas de 5 % jusqu'à ce qu'elle soit définie positive (les signes sont conservés).
- **Hypothèses et limites :** corrélations constantes. Les corrélations par défaut sont des ordres de grandeur pédagogiques (ADR-007 D5, ADR-009 D5), remplacées par l'estimation sur l'historique dès son import (F-MKT-13) : paires connues (or et argent 0,75, WTI et Brent 0,90, EUR/USD et USD/TND −0,60…), puis, pour deux actions ou indices, 0,45 sur la même place, 0,40 dans la même région, 0,30 entre régions, 0,70 entre un indice et une action de sa région, 0,10 entre la Bourse de Tunis et une autre région ; 0 sinon.
- **Source :** Glasserman, 2003, §2.3.3 ; O. Ledoit, M. Wolf, « A well-conditioned estimator for large-dimensional covariance matrices », *Journal of Multivariate Analysis* 88, 2004 (idée du rétrécissement).
- **Exemple calculé à la main :** $R = \begin{pmatrix}1 & 0{,}5\\ 0{,}5 & 1\end{pmatrix}$ ⇒ $L = \begin{pmatrix}1 & 0\\ 0{,}5 & \sqrt{0{,}75}\end{pmatrix}$ ; $L \cdot (1, 1)^\top = (1 ;\; 0{,}5 + 0{,}866\,025) = $ **(1 ; 1,366 025)**. Sur 50 000 tirages, la corrélation empirique retrouve la cible à 0,02 près.
- **Implémentation :** `price_models.py::cholesky_factor`, `correlated_shocks` ; `correlation_defaults.py::default_correlation`, `shrink_until_positive_definite`
- **Test :** `test_price_models.py::TestCholesky`, `test_market_simulator.py::TestDefaultCorrelations` (dont `test_regions_indices_and_the_tunis_market`)

### F-MKT-06 — Prix d'une obligation à taux fixe

- **Exigences :** UI-06 (cotation des obligations), ANA-02 (rendement, tranche 5).
- **Définition :** pour un nominal de 100, coupons $C = 100 \cdot c / f$ payés $f$ fois par an, flux $F_i$ aux dates $t_i$ (années, ACT/365 fixe) :

  $$ P_{\text{plein}} = \sum_i F_i \, e^{-(y(t_i) + s)\,t_i}, \qquad \text{CC} = C \cdot \frac{\text{jours écoulés}}{\text{jours de la période}}, \qquad P_{\text{coté}} = P_{\text{plein}} - \text{CC} $$

- **Variables :** $y(t)$ taux zéro de la courbe (F-MKT-04), $s$ écart de crédit de l'émetteur (points de base), CC coupon couru (ACT/ACT).
- **Hypothèses et limites :** actualisation continue ; conventions simplifiées (pas de jours ouvrés ni de règlement à J+1).
- **Courbe utilisée :** en mode Simulé, la courbe simulée (Vasicek sur les facteurs). En mode Réel différé, la **dernière courbe officielle** de l'émetteur (ADR-014) : Trésor américain, Bundesbank, ou courbe AAA de la BCE plus un écart fixe estimé pour l'OAT (75 pb) et le BTP (89 pb). Le prix du jour est calculé sur la courbe du jour, la clôture de la veille sur la courbe précédente (`official_curve.py::bond_clean_price`, `tests/test_official_curves.py`).
- **Source :** Hull, chap. 4 ; F. Fabozzi, *Bond Markets, Analysis and Strategies* ; ICMA, règle 251 (coupon couru ACT/ACT).
- **Exemple calculé à la main :** coupon annuel 4 %, échéance 01/01/2027, règlement le 01/01/2025, courbe plate à 4 % : $4 e^{-0{,}04} + 104 e^{-0{,}08} = 3{,}843\,158 + 96{,}004\,100 = $ **99,847 257** (coupon couru nul un jour de coupon). Avec 75 pb d'écart : $4 e^{-0{,}0475} + 104 e^{-0{,}095} = 3{,}814 + 94{,}575 = $ **98,389**. Coupon semestriel de 1,5, du 15/05 au 15/08 : $1{,}5 \cdot 92/184 = $ **0,75**.
- **Implémentation :** `services/market-engine/app/domain/bond_pricing.py::clean_price`
- **Test :** `tests/domain/test_bond_pricing.py`

### F-MKT-07 — Temps de séance (annualisation)

- **Exigences :** UI-06.
- **Définition :** une volatilité annuelle s'étale sur les heures de séance, pas sur la nuit :

  $$ \Delta t = \frac{\text{secondes écoulées}}{252 \times \text{durée moyenne d'une séance (s)}} $$

- **Exemple calculé à la main :** NYSE, 6 h 30 par jour : $252 \times 23\,400 = $ **5 896 800 s** ; Forex, 24 h par jour ouvré : $252 \times 86\,400 = $ **21 772 800 s**. Avec $\sigma = 19\,\%$, une seconde de séance donne un écart-type de $0{,}19/\sqrt{5\,896\,800} \approx 0{,}0078\,\%$, soit environ 0,7 centime sur 91 USD.
- **Implémentation :** `trading_session.py::WeeklySchedule.trading_seconds_per_year`
- **Test :** `test_trading_session.py::test_trading_seconds_per_year_follows_the_length_of_a_session`, `test_market_simulator.py::test_one_second_of_session_moves_a_stock_by_about_a_tick`

### F-MKT-08 — Volume d'un tick

- **Définition :** $V = \text{VQM} \cdot \dfrac{\Delta t_{\text{tick}}}{\text{durée de séance}} \cdot e^{sZ - s^2/2}$, avec $s = 0{,}5$ : le facteur aléatoire vaut 1 en moyenne, le volume quotidien moyen (VQM) est respecté.
- **Exemple calculé à la main :** VQM = 16 772 377 titres, séance de 23 400 s, tick d'1 s, $Z = s/2 = 0{,}25$ (facteur 1) : $16\,772\,377 / 23\,400 = 716{,}77$ ⇒ **717**. Devises : VQM = 0 ⇒ **0** (pas de volume centralisé).
- **Implémentation :** `quote.py::tick_volume` — **Test :** `TestQuotes::test_tick_volume_is_the_share_of_the_average_daily_volume`

### F-MKT-09 — Arrondi au pas de cotation

- **Définition :** $P = \operatorname{round}_{\text{pair}}(p / \text{pas}) \times \text{pas}$, en `Decimal`, au plus proche, au pair en cas d'égalité (HALF_EVEN, CLAUDE.md §9).
- **Exemple calculé à la main :** 91,235 au pas 0,01 → 9 123,5 pas → **91,24** (9 124 est pair) ; 91,225 → **91,22** ; 54,5074 au pas 0,005 → 10 901,48 pas → **54,505** ; 6,661 24 au pas 0,0005 → **6,6610**.
- **Implémentation :** `quote.py::round_to_tick` — **Test :** `TestQuotes::test_prices_are_rounded_to_the_tick_half_to_even`

### F-MKT-10 — Variation depuis la clôture précédente

- **Définition :** $\Delta = P - P_{\text{clôture}}$ ; $\Delta\% = \Delta / P_{\text{clôture}}$ (6 décimales, HALF_EVEN ; 0 si la clôture est nulle).
- **Exemple calculé à la main :** 91,41 − 91,18 = **0,23** ; 0,23 / 91,18 = 0,002 522 48… → **0,002522**, affiché « +0,25 % ».
- **Implémentation :** `services/core-api/.../market/domain/Quote.java#changeRatio` — **Test :** `QuoteTest#theChangeIsMeasuredFromThePreviousClose`

### F-MKT-11 — Bougies : agrégation OHLCV et journée de bourse

- **Exigences :** UI-07 (graphiques de 1 minute à 1 mois), ANA-03.
- **Définition :** une bougie résume les cotations d'une période $[t_0, t_0 + d)$ :

  $$ O = P_{\text{première}},\quad H = \max P,\quad L = \min P,\quad C = P_{\text{dernière}},\quad V = \sum v $$

  - M1, M5, H1 : périodes alignées sur l'heure UTC, $t_0 = \lfloor (t - 1970) / d \rfloor \cdot d$ ;
  - D1 : la **journée de bourse** de la place, dans son fuseau ; sur le Forex et le CME, elle commence à 17:00 (New York, Chicago) : un prix du dimanche 18:00 compte pour lundi ;
  - W1 (semaine du lundi) et MN1 (mois civil) : agrégées à partir des bougies D1, avec les mêmes règles.
  - l'historique importé (Yahoo Finance) suit la même règle : sur le CME, la séance du soir publiée par Yahoo (horodatée à l'heure du téléchargement) compte pour la journée suivante.
- **Mode Réel différé (ADR-007 D17)** :
  - la bougie est datée de l'heure du cours chez le fournisseur (`quotedAt`), pas de sa réception ;
  - son volume est l'écart du volume cumulé de la séance publié par le fournisseur, $\Delta V = V_{\text{cumulé}}(t) - V_{\text{cumulé}}(t^-)$, où $t^-$ est la lecture précédente **de la même séance** ;
  - à la première lecture d'une séance, $\Delta V = V_{\text{cumulé}}(t)$ : la bougie D1 vaut ainsi le volume publié de la séance (un seul volume par séance sur la fiche, EXT-240 / AUD-03) ; la répartition dans la journée de ce qui précède cette lecture n'est pas connue (elle tombe dans la bougie de moins d'un jour de cette lecture) ;
  - une lecture sans volume (réponse groupée « spark » de Yahoo, volume 0) garde le dernier volume cumulé connu de la séance : $V_{\text{cumulé}}(t) = \max(V_{\text{reçu}}, V_{\text{cumulé}}(t^-))$. Avant EXT-240, elle remettait l'écart à zéro et la lecture détaillée suivante recomptait tout le volume du jour (volumes gonflés de ×2 à ×9 du 03/11 au 24/11/2026) ;
  - Exemple : 1 000 000 puis 1 250 000 dans la même minute → bougie de **1 250 000** (1 000 000 à la première lecture, 250 000 ensuite) ; lectures 1 000 → 0 (spark) → 1 500 → bougie D1 de **1 500**, jamais 2 500 (`test_only_real_quotes_make_candles_dated_at_the_provider_time`, `test_a_reading_without_volume_never_makes_the_next_one_count_the_day_twice`, `test_session_volume.py`).
  - **Volume des séances terminées (EXT-240) :** le fil ne connaît le volume qu'aux réponses détaillées du fournisseur ; un instrument peu regardé n'en reçoit que de groupées, et sa bougie D1 resterait à 0 ou incomplète. Chaque soir à 22 h UTC (official-data, après la clôture de New York, avant la séance du soir du CME), les séances **terminées** des 7 derniers jours reprennent le volume journalier publié par Yahoo (graphique journalier) ; `task data:rebuild-real-candles` fait de même à la demande (depuis le 02/11/2026 pour corriger AUD-03). La séance en cours n'est jamais touchée. Les bougies M1, M5 et H1 du 03/11 au 24/11/2026 gardent leur volume, qu'aucune source ne permet de reconstituer (limite écrite, ADR-107 D9).
  - **Obligation (prix calculé sur une courbe officielle) :** le prix est daté de midi UTC du jour de la courbe, le même jour civil sur toutes les places ; avant EXT-240 (minuit UTC), la courbe du lundi donnait une bougie D1 du dimanche à New York (AUD-05). Les bougies D1 réelles des obligations depuis le 02/11/2026 sont recalculées sur les courbes enregistrées (`task data:rebuild-real-candles`).
- **Enregistrement :** le fil envoie toutes les 5 s les bougies modifiées avec le **volume ajouté depuis le dernier envoi** ; la base additionne ($V_{\text{base}} + \Delta V$) et garde $\max(H)$ et $\min(L)$. Après un redémarrage en pleine bougie, rien n'est perdu ni compté deux fois.
- **Conservation :** M1 7 jours, M5 60 jours, H1 2 ans ; D1 sans limite.
- **Exemple calculé à la main :** KO, minute de 14:00 UTC, cotations 91,20 (volume 10), 91,40 (5), 91,10 (7), 91,30 (3) → $O$ = 91,20, $H$ = 91,40, $L$ = 91,10, $C$ = 91,30, $V$ = 10 + 5 + 7 + 3 = **25**. Enregistrée une fois avec 10, puis avec 4 de plus → **14** en base.
- **Implémentation :** `market-engine/app/domain/candles.py` ; `services/candle_repository.py::save_aggregated`
- **Test :** `test_candles.py::TestAggregator`, `test_a_stock_trading_day_is_the_local_date`, `test_the_forex_day_rolls_over_at_five_pm_in_new_york`, `test_weeks_and_months_are_computed_from_daily_candles` ; `test_candles_integration.py`

### F-MKT-12 — Historique synthétique à rebours

- **Exigences :** ANA-03 (« réel si disponible, sinon simulé et étiqueté »). Affiché « Synthétique ».
- **Définition :** 1 260 jours ouvrés (5 × 252) **avant** la date de référence, construits à rebours depuis le prix de référence $P_N$, pour se raccorder exactement au prix de départ du mode Simulé :

  $$ P_{t-1} = P_t \, e^{-r_t}, \qquad r_t \sim \mathcal{N}\!\left((\mu - \tfrac{\sigma^2}{2})\,\Delta t,\; \sigma\sqrt{\Delta t}\right), \quad \Delta t = \tfrac{1}{252} $$

  Ouverture : clôture de la veille × $e^{\varepsilon}$, $\varepsilon \sim \mathcal{N}(0;\, 0{,}3\,\sigma_j)$ ; mèches : $\pm |\mathcal{N}(0;\, 0{,}5\,\sigma_j)|$ autour du corps, avec $\sigma_j = \sigma / \sqrt{252}$. Obligations : facteurs de la courbe remontés par le même processus de Vasicek (F-MKT-03, stationnaire : il se lit dans les deux sens du temps), puis prix de l'émission sur la courbe de chaque jour (F-MKT-06).
- **Hypothèses et limites :** graine fixe (2026, CRC32 du symbole) : le même historique à chaque installation ; pas de jours fériés.
- **Exemple calculé à la main :** volatilité nulle, dérive 25,2 %/an → 0,1 % par jour ; 4 jours avant 100 : $100 \cdot e^{-0{,}004} = $ **99,6008**.
- **Implémentation :** `market-engine/app/domain/synthetic_history.py` ; `services/history_service.py::ensure_history`
- **Test :** `test_synthetic_history.py::test_without_volatility_the_path_follows_the_drift_backward`, `test_the_path_ends_exactly_on_the_reference_price` ; `test_candles_integration.py`

### F-MKT-13 — Corrélations estimées sur l'historique

- **Exigences :** ANA-03, ADM-06 (corrélations du mode Simulé). Remplacent les corrélations par défaut (F-MKT-05) dès l'import de l'historique réel.
- **Définition :** pour chaque facteur de risque du mode Simulé, une série journalière :
  - action, devise, matière première : $r_t = \ln(P_t / P_{t-1})$ (jours où les deux prix sont positifs) ;
  - facteur de courbe (niveau, pente, courbure, F-MKT-04) : $\Delta x_t = x_t - x_{t-1}$.

  Une série qui ne couvre pas la fenêtre de 504 séances est mise de côté : elle reçoit ses corrélations par défaut (F-MKT-17). On garde les jours communs aux séries restantes, puis les 504 derniers (2 ans), et l'on calcule la corrélation de Pearson de chaque paire :

  $$ \rho_{XY} = \frac{\sum (x_i - \bar x)(y_i - \bar y)}{\sqrt{\sum (x_i - \bar x)^2 \, \sum (y_i - \bar y)^2}} $$

  La matrice est ensuite rendue définie positive si besoin (rapprochement de l'identité, F-MKT-05).
- **Hypothèses et limites :** 60 jours communs au minimum. Les places ferment à des heures différentes (Paris avant New York) : les corrélations entre places sont un peu sous-estimées.
- **Exemple calculé à la main :** $x = 1, 2, 3, 4$ ; $w = 1, 3, 2, 4$ ; $v = 1, 2, 4, 3$ (motif répété 15 fois). Écarts à la moyenne 2,5 : sommes des carrés = 5. $\text{cov}(x, w) = 2{,}25 - 0{,}25 - 0{,}25 + 2{,}25 = 4$ → $\rho$ = **0,8** ; $\text{cov}(x, v) = 4$ → **0,8** ; $\text{cov}(w, v) = 2$ → **0,4**. Rendements : $\ln(110/100)$ = **0,095 310** ; $\ln(99/110)$ = **−0,105 361**.
- **Implémentation :** `market-engine/app/domain/correlation_estimate.py` ; `services/simulation_factory.py::simulation_correlation`
- **Test :** `test_correlation_estimate.py`, `test_simulation_correlation.py`, `test_history_import_integration.py::test_only_the_latest_correlation_estimate_is_active`

### F-MKT-14 — Correction des erreurs de l'historique des devises

- **Exigences :** ANA-03 ; règle d'or 6 (chaque correction est listée dans le rapport d'import).
- **Définition :** trois règles, appliquées aux seules devises, dans cet ordre :
  1. **journée isolée** retirée si $|C_t / C_{t-1} - 1| > 10\,\%$ et $|C_t / C_{t+1} - 1| > 10\,\%$ alors que $|C_{t+1} / C_{t-1} - 1| < 3\,\%$ ;
  2. **clôture reconstruite** si $O_t = C_t$ alors que $H_t > L_t$ : $C_t \leftarrow O_{t+1}$ (marché continu), et $H_t$, $L_t$ élargis si besoin ;
  3. **mèche aberrante** : si $L_t < 0{,}65 \cdot \min(O_t, C_t)$ alors $L_t \leftarrow \min(O_t, C_t)$ ; si $0{,}65 \cdot H_t > \max(O_t, C_t)$ alors $H_t \leftarrow \max(O_t, C_t)$.
- **Pourquoi ces seuils :** aucune devise majeure n'a perdu 35 % en une séance ; le record réel, USD/CHF le 15/01/2015 (plus bas à 71,9 % du corps), est gardé. Règle 2 : sur ces jours, le lendemain tombe dans la fourchette du jour dans 74 % des cas, la veille dans 44 % : la valeur publiée est l'ouverture.
- **Exemple calculé à la main :** EUR/USD 05/12/2008 : 1,2717 ; 08/12 : 1,4918 ; 09/12 : 1,29261. $1{,}4918 / 1{,}2717 - 1 = +17{,}3\,\%$ et $1{,}4918 / 1{,}29261 - 1 = +15{,}4\,\%$ (> 10 %), $1{,}29261 / 1{,}2717 - 1 = +1{,}6\,\%$ (< 3 %) → le 08/12 est **retiré**. EUR/GBP 17/03/2008 : $L$ = 0,0066 < 0,65 × 0,78 = 0,507 → $L$ = **0,78**.
- **Implémentation :** `market-engine/app/domain/history_cleaning.py`
- **Test :** `test_history_cleaning.py`

### F-MKT-15 — Rejeu : chemin d'une journée contraint par ses prix réels

- **Exigences :** ANA-03, ADM-06 (mode Rejeu historique, CLAUDE.md §5).
- **Définition :** pour une journée réelle $(O, H, L, C)$, un chemin de $N = 390$ prix (une minute de séance à New York) :
  1. ordre des extrêmes : journée haussière ($C \ge O$) → le plus bas d'abord ; baissière → le plus haut d'abord ;
  2. instants des extrêmes : $t_1 \sim \mathcal{U}(0{,}15 ; 0{,}45)$ et $t_2 \sim \mathcal{U}(0{,}55 ; 0{,}85)$ (part de la journée) ;
  3. entre deux points imposés $(a \to b)$ sur $n$ pas, un **pont brownien** : $B_k = a + (b-a)\frac{k}{n} + W_k - \frac{k}{n} W_n$, avec $W$ une marche gaussienne d'écart-type $0{,}15\,(H-L)/\sqrt{N}$ par pas ;
  4. rognage dans $[L, H]$ : le chemin ne sort jamais de la journée réelle.

  Prix à l'avancement $p \in [0, 1]$ : interpolation linéaire entre les deux points voisins de la position $p\,(N-1)$.
- **Hypothèses et limites :** seuls $O$, $H$, $L$, $C$ sont réels ; le chemin entre eux est reconstruit (badge « Rejeu »). Même graine pour un instrument et un jour : un rejeu se répète à l'identique. Prix négatifs acceptés (pétrole, 20/04/2020).
- **Exemple calculé à la main :** chemin $[10, 20, 30]$ ; avancement 0,25 → position $0{,}25 \times 2 = 0{,}5$ → $10 + 0{,}5 \times (20 - 10) = $ **15**. Journée $O = 100$, $H = 105$, $L = 98$, $C = 104$ (haussière) : premier prix **100**, dernier **104**, maximum **105**, minimum **98**, le plus bas avant le plus haut.
- **Implémentation :** `market-engine/app/domain/replay.py`
- **Test :** `test_replay.py`

### F-MKT-16 — Rejeu : horloge virtuelle et avancement dans la journée

- **Exigences :** ANA-03, ADM-06 (vitesse ×1 à ×1000).
- **Définition :**
  - instant rejoué : $t_v = t_{v,0} + s \cdot (t_r - t_{r,0})$, avec $s$ la vitesse ; quand toutes les places sont fermées, $t_v$ saute à la prochaine ouverture et l'horloge repart de là ;
  - départ : $t_{v,0} = \min_{\text{places}} \text{début de la journée de bourse de la date choisie}$ ;
  - avancement de la journée $d$ : $p = \dfrac{\text{secondes de séance entre le début de } d \text{ et } t_v}{\text{secondes de séance de } d}$ ; marché ouvert 24 h/24 : part de la journée écoulée ;
  - volume à l'avancement $p$ : $V_d \cdot p$ (arrondi) ;
  - dans l'interface, entre deux battements de cœur : $t_v + s \cdot (\text{maintenant} - \text{battement})$.
- **Exemple calculé à la main :**
  - 10 s réelles à ×60 → **10 minutes** rejouées ;
  - NYSE, mardi 27/10/2026, séance de 13:30 à 20:00 UTC (6 h 30) ; à 16:45 UTC, 3 h 15 sont écoulées → $p$ = **0,5**, volume 13 000 000 × 0,5 = **6 500 000** ;
  - samedi 07/03/2020 12:00 UTC → saut au dimanche 08/03, 17:00 à New York (passage à l'heure d'été ce jour-là, UTC-4) = **21:00 UTC** ;
  - départ le 26/10/2026 : le Forex commence sa journée la veille à 17:00 à New York (heure d'été) → **25/10/2026 21:00 UTC**.
- **Implémentation :** `market-engine/app/domain/replay.py`, `services/replay_feed.py`, `services/replay_feed_builder.py::replay_start` ; interface : `features/markets/utils/replay-clock.ts`
- **Test :** `test_replay.py`, `test_replay_feed.py`, `replay-clock.test.ts`

### F-MKT-17 — Corrélations complétées pour un facteur sans historique réel

- **Exigences :** ADM-02 (instrument ajouté par l'administrateur), ADM-06 (corrélations du mode Simulé). ADR-007 D20.
- **Problème :** l'estimation sur l'historique réel (F-MKT-13) ne couvre pas un instrument ajouté, qui n'a qu'un historique synthétique (F-MKT-12). Revenir aux corrélations par défaut (F-MKT-05) pour tout le marché perdrait les corrélations estimées.
- **Définition :** facteurs couverts $A$ (estimation $E$), nouveaux facteurs $N$ (valeurs par défaut $F$), corrélations croisées par défaut $D$ :

  $$ R(s) = \begin{pmatrix} E & s\,D \\ s\,D^\top & F \end{pmatrix}, \qquad s \in \{1;\ 0{,}95;\ \dots;\ 0\} $$

  On garde le plus grand $s$ pour lequel $R(s)$ est définie positive (Cholesky réussit). $E$ et $F$ le sont : pour $s = 0$, $R(0)$ est diagonale par blocs, donc définie positive, et la recherche s'arrête toujours.
- **Exemple calculé à la main :** $E_{AB} = 0{,}9$ ; le nouveau facteur $C$ est à $+0{,}5$ de $A$ et $-0{,}5$ de $B$ par défaut. Le déterminant de $R(s)$ vaut $1 + 2 \cdot 0{,}9 \cdot (0{,}5s)(-0{,}5s) - 0{,}81 - 2 \cdot 0{,}25 s^2 = 0{,}19 - 0{,}95 s^2$, positif si $s < 0{,}447$ :
  - $s = 0{,}45$ donne $-0{,}0024$, refusé ;
  - $s = 0{,}40$ donne $+0{,}038$, retenu.

  Résultat : $C$ est à $+0{,}20$ de $A$ et $-0{,}20$ de $B$, et $A$–$B$ reste à $0{,}9$.
- **Implémentation :** `market-engine/app/domain/correlation_completion.py::complete_correlation` ; `simulation_factory.py::simulation_correlation`
- **Test :** `test_correlation_completion.py::test_the_estimate_is_kept_and_the_new_factor_is_attenuated_until_the_matrix_is_valid`, `test_simulation_correlation.py`

### F-MKT-18 — Données de départ d'un instrument du catalogue élargi

- **Exigences :** TRD-01 (catalogue), TRD-02 (modèle d'exécution : volume moyen). ADR-016 D2.
- **Définitions**, sur un an de cours journaliers (séances sans clôture ignorées) :
  - prix de référence : la dernière clôture $P_n$ ;
  - volatilité annualisée : $\sigma = s(r) \sqrt{252}$, où $r_t = P_t / P_{t-1} - 1$ sont les rendements simples et $s$ l'écart-type sans biais ($n - 1$), comme F-RSK-01 ; pas de volatilité sous 20 séances (la valeur par défaut de la classe est gardée) ;
  - volume quotidien moyen : moyenne des volumes positifs des 60 dernières séances ;
  - pas de cotation : $\text{pas} = \min\left(\text{pas de la place},\ 10^{\lfloor \log_{10}(0{,}0005\,P_n) \rfloor}\right)$. Le pas ne dépasse pas 0,05 % du prix ; un prix courant garde celui de la place.
- **Unités :** prix dans la devise affichée (les cotations en pence ou en cents sont multipliées par 0,01) ; $\sigma$ en fraction par an.
- **Exemple calculé à la main :** 21 clôtures alternées $100, 101, 100, \dots, 100$.
  - Rendements : $+0{,}01$ et $100/101 - 1 = -0{,}0099010$, dix fois chacun ; moyenne $m = 0{,}0000495$.
  - Écarts à la moyenne : $\pm 0{,}0099505$ ; $s = \sqrt{20 \times 0{,}0099505^2 / 19} = 0{,}010209$.
  - $\sigma = 0{,}010209 \times \sqrt{252} = 0{,}1621$.
  - Pas : prix $0{,}80$ sur une place à $0{,}01$ : $0{,}80 \times 0{,}0005 = 0{,}0004$, donc $10^{-4}$ ; prix $38$ : $0{,}019$, donc $10^{-2}$, le pas de la place.
- **Implémentation :** `market-engine/app/domain/reference_statistics.py`
- **Test :** `test_reference_statistics.py::test_last_close_average_volume_and_volatility_of_an_alternating_series`, `test_tick_size_is_the_market_tick_or_finer_for_a_low_price`


---

### F-MKT-19 — Variation sur une période

- **Exigences :** UI-06, OBJ-03 (résumé des marchés de la page d'accueil, ADR-022 D2).
- **Définition :** $\Delta = P_{\text{dernier}} / P_{\text{départ}} - 1$, où $P_{\text{départ}}$ est la clôture de la séance qui précède les $n$ séances de la période ($n$ = 1, 5, 21, 252 ; tout l'historique : la première séance). Si l'historique est plus court que la période, le départ est la première séance, et l'écran le dit.
- **Unités :** fraction (affichée en %, signée, avec ▲ ou ▼) ; pour un taux à 10 ans, l'écart est donné en points de pourcentage, pas en variation relative.
- **Direct :** le départ est relevé tous les quarts d'heure ; le dernier cours est relu à chaque appel. Sur un jour, une séance commencée après le relevé est comparée à la veille.
- **Exemple calculé à la main :** clôtures …, 100, 105, 110 : un jour $110/105 - 1 = +4{,}7619\,\%$ ; sept séances 90, 100, 101, 102, 104, 108, 110 : une semaine part de la 2e (100) : $110/100 - 1 = +10\,\%$.
- **Implémentation :** `market-engine/app/domain/market_overview.py::period_statistics`, `change_since`
- **Test :** `test_market_overview.py::TestPeriodStatistics`, `test_market_overview_integration.py::TestMovers`

### F-MKT-20 — Amplitude du jour

- **Définition :** $A = (H - L) / C_{\text{veille}}$, plus haut et plus bas de la séance rapportés à la clôture de la veille.
- **Exemple :** veille 100, séance entre 102 et 104 : $A = 2/100 = 2\,\%$.
- **Implémentation et test :** comme F-MKT-19 (`test_one_day_compares_the_last_close_to_the_day_before`).

### F-MKT-21 — Volatilité annualisée d'une période

- **Définition :** $\sigma = s(r)\sqrt{252}$ sur les rendements simples des séances de la période, $s$ écart-type sans biais ($n-1$) ; la même formule que F-RSK-01 (`risk_metrics.annualized_volatility`).
- **Exemple :** 100, 110, 99 : rendements $+10\,\%$ et $-10\,\%$ ; $s = \sqrt{2 \times 0{,}1^2 / 1} = 0{,}141421$ ; $\sigma = 0{,}141421 \times \sqrt{252} = 2{,}245$.
- **Test :** `test_the_volatility_of_a_period_is_annualized`.

### F-MKT-22 — Activité relative

- **Définition :** $\text{AR} = \bar V_{\text{période}} / \bar V_{60}$ : volume moyen des séances de la période, rapporté au volume moyen des 60 séances qui la précèdent. 1 : activité habituelle ; 2 : deux fois plus d'échanges que d'habitude. Aucune valeur sans volume publié (devises, obligations calculées) ni sur tout l'historique.
- **Pourquoi pas le volume brut :** il mêle des devises et des tailles de titres différentes ; un rapport à l'habitude se compare d'un instrument à l'autre.
- **Exemple :** 60 séances à 1 000, puis 3 000 et 1 000 : $\bar V = 2\,000$, soit $\text{AR} = 2{,}0$.
- **Données (EXT-240, AUD-03) :** les volumes D1 des séances réelles du 03/11 au 24/11/2026 étaient gonflés (×2 à ×9 : une lecture sans volume faisait recompter tout le volume du jour, voir F-MKT-11), et l'activité relative des plus fortes variations montait à 10-19. Les bougies D1 sont remises au volume journalier publié par Yahoo (`task data:rebuild-real-candles`) et le fil ne recompte plus : le rapport se calcule de nouveau sur des volumes cohérents (vérifié sur la plateforme, rapport EXT-240 § 3).
- **Séances terminées seulement (EXT-240) :** la séance en cours n'entre jamais dans le calcul : son volume est partiel, et le fournisseur ne le publie qu'à ses réponses détaillées (la réponse groupée n'en a pas). Sur « 1 jour », pendant la séance, il n'y a donc pas de mesure ; sur une semaine, les séances terminées de la semaine. Exemple : 60 séances à 1 000, une séance terminée à 3 000, la séance en cours à 200 : sur 2 séances, $3\,000 / 1\,000 = 3{,}0$ ; sur 1 jour, aucune mesure (jamais $0{,}2$) ; la séance passée, $200 / ((59 \times 1\,000 + 3\,000)/60) \approx 0{,}19$.
- **Habitude publiée (EXT-240) :** seules les séances au volume publié (> 0) font l'habitude, et il en faut au moins 20 : un historique synthétique (volume 0) diluait la moyenne, et un indice au passé synthétique ressortait à 8 ou 9 fois son habitude. Exemple : 52 séances synthétiques, 8 réelles à 300, une à 400 → aucune mesure ; 40 synthétiques, 20 réelles à 300, une à 400 → $400/300 \approx 1{,}33$.
- **Implémentation :** `market_overview.py::relative_volume` · **Test :** `TestRelativeVolume`, `test_the_session_in_progress_is_never_compared_to_whole_sessions`, `test_a_synthetic_history_without_volume_is_not_a_habit`.

### F-MKT-23 — Largeur du marché

- **Exigence :** EXT-243, B.2 (Command Center, zone « Pouls des marchés ») ; ADR-110 B2.
- **Définition :** chaque instrument classable du jour (les mêmes que les classements du jour ; en Réel différé, sans cours simulé mêlé aux cours réels, règle d'or 19) compte une hausse si sa variation du jour (F-MKT-19) est > 0, une baisse si elle est < 0, sinon il est inchangé. Part des hausses : $h / (h + b)$ ; aucune si rien n'a bougé.
- **Exemple calculé à la main :** variations $+1{,}2\%$, $-0{,}4\%$, $0$, $+3\%$, $-1\%$, $+0{,}2\%$ → 3 hausses, 2 baisses, 1 inchangé ; part des hausses $3/5 = 60\%$.
- **À l'écran :** « Calculé », avec les nombres de hausses et de baisses.
- **Implémentation :** `market_pulse.py::market_breadth` · **Test :** `TestMarketBreadth`.

### F-MKT-24 — Volatilité réalisée sur 20 séances

- **Définition :** écart-type (estimateur sans biais, $n-1$) des 20 derniers rendements simples journaliers, annualisé par $\sqrt{252}$ (`TRADING_DAYS_PER_YEAR`). Il faut 21 clôtures ; sinon, aucune mesure. Les clôtures sont celles du relevé d'un mois (`period_statistics`), la dernière à la clôture du moment.
- **Exemple calculé à la main (3 séances) :** clôtures 100, 102, 101, 103 → rendements $+2\%$, $-0{,}9804\%$, $+1{,}9802\%$ ; moyenne $0{,}99994\%$ ; écart-type $1{,}71504\%$ ; $\times\sqrt{252} = 27{,}225\%$.
- **À l'écran :** « Volatilité S&P 500 · 20 séances », « Calculé ».
- **Implémentation :** `market_pulse.py::realized_volatility` · **Test :** `TestRealizedVolatility`.

### F-MKT-25 — Tendance sur 20 séances

- **Définition :** rendement simple de la clôture d'il y a 20 séances à la dernière : $C_t / C_{t-20} - 1$. Aucun sans 21 clôtures, ou si la clôture de départ n'est pas positive.
- **Exemple calculé à la main :** 100, dix-neuf clôtures à 101, puis 103 → $103/100 - 1 = +3\%$.
- **Implémentation :** `market_pulse.py::trend_return` · **Test :** `TestTrendReturn`.

### F-MKT-26 — Régime du marché

- **Définition :** deux votes, chacun $-1$, $0$ ou $+1$ :
  - la largeur (F-MKT-23) : part des hausses $\geq 60\%$ → $+1$ ; $\leq 40\%$ → $-1$ ; sinon $0$ ;
  - la tendance moyenne (F-MKT-25) des grands indices des places réelles (S&P 500, Euro Stoxx 50, CAC 40 ; jamais le TUNINDEX simulé) : $\geq +2\%$ → $+1$ ; $\leq -2\%$ → $-1$ ; sinon $0$.

  Leur somme $s$ donne le sens ($s > 0$ haussier, $s < 0$ baissier, $s = 0$ « sans tendance nette ») et la force ($|s| = 2$ marqué, $|s| = 1$ modéré). Une mesure absente ne vote pas ; sans aucune mesure, aucun régime. La volatilité du S&P 500 (F-MKT-24) ne vote pas : elle qualifie le régime, basse sous 15 %, élevée au-dessus de 25 %, normale entre les deux.
- **Seuils :** pédagogiques, choisis par Floorlight et écrits ici : 60 / 40 % pour une majorité nette d'instruments ; 2 % en 20 séances, soit environ 25 % l'an ; 15 et 25 % pour la volatilité annualisée d'un grand indice, l'ordre de grandeur du VIX calme et agité. Ce ne sont pas des normes publiées.
- **Exemple calculé à la main :** 65 % de hausses ($+1$), indices $+3\%$ et $+2\%$, soit $+2{,}5\%$ en moyenne ($+1$) → $s = 2$ : « Régime haussier marqué » ; volatilité 12 % : basse. Avec 58 % de hausses ($0$) et $+2{,}1\%$ ($+1$) → « Régime haussier modéré ».
- **Bornes :** comprises (60 % tout juste vote $+1$). Chaque mesure est arrondie à $10^{-9}$ avant d'être comparée : une baisse de 2 % calculée en flottants ($2{,}254 / 2{,}3 - 1 = -0{,}019999999999999907$) vote bien $-1$. La réponse nomme les indices qui ont vraiment voté (assez de clôtures) et le mode du moteur : en Simulé ou en Rejeu, le régime porte sur des cours simulés et l'écran le dit.
- **À l'écran :** un libellé court, une pastille, une flèche, la mention « Calculé », et une phrase construite par règles à partir des trois mesures, sans IA générative. Jamais une recommandation d'investissement.
- **Implémentation :** `market_pulse.py::market_regime` · **Test :** `TestMarketRegime`, `test_market_pulse_service.py`.
---

### F-MKT-27 — Courbe d'exemple d'une fiche publique

- **Exigence :** EXT-244 (audit de design) ; règle d'or 19 : jamais présentée comme un cours réel.
- **Définition :** le GBM de F-MKT-01 sans dérive, en base 100, sur 120 séances : $P_{t+1} = P_t \exp(\sigma Z - \sigma^2/2)$, $\sigma = 1{,}2\,\%$ par séance, $Z$ gaussien (Box-Muller) tiré par une graine calculée sur le symbole : la même fiche montre toujours la même courbe.
- **À l'écran :** « Simulé », sans devise, « sans lien avec le vrai cours », seulement quand le fournisseur réserve le cours aux inscrits.
- **Exemple calculé à la main :** $P = 100$, $Z = 1$ : $100 \times e^{0{,}012 - 0{,}000072} = 101{,}20$.
- **Implémentation :** `simulated-demo.ts` · **Test :** `simulated-demo.test.ts`.

## Analyse technique (F-ANA)

Calculés côté serveur (`market-engine/app/domain/indicators.py`) sur les mêmes bougies que le graphique, avec des bougies de chauffe chargées en plus (ADR-007 D13) : la première valeur affichée est déjà juste. Statistiques en `float64` (CLAUDE.md §9). Exemple commun : clôtures $10, 11, 12, 11, 13, 12$.

### F-ANA-01 — Moyennes mobiles simple (SMA) et exponentielle (EMA)

- **Exigences :** ANA-01, UI-07 (superposées aux prix).
- **Définition :** $\text{SMA}_n(t) = \frac{1}{n}\sum_{k=0}^{n-1} C_{t-k}$ ; $\text{EMA}_n(t) = \alpha\, C_t + (1-\alpha)\,\text{EMA}_n(t-1)$, avec $\alpha = \frac{2}{n+1}$, amorcée par la SMA des $n$ premières clôtures. Indéfinie (rien n'est affiché) avant $n$ bougies.
- **Exemple calculé à la main :** SMA 3 : $(10+11+12)/3 = $ **11** ; puis **11,3333** ; **12** ; **12**. EMA 3 ($\alpha = 0{,}5$) : départ **11**, puis $0{,}5 \times 11 + 0{,}5 \times 11 = $ **11**, $0{,}5 \times 13 + 0{,}5 \times 11 = $ **12**, $0{,}5 \times 12 + 0{,}5 \times 12 = $ **12**.
- **Source :** J. Murphy, *Technical Analysis of the Financial Markets*, 1999, chap. 9.
- **Test :** `test_indicators.py::TestMovingAverages`, propriété « la moyenne d'un prix constant est ce prix »

### F-ANA-02 — RSI de Wilder

- **Exigences :** ANA-01.
- **Définition :** variations $\Delta_t = C_t - C_{t-1}$ ; hausses $G_t = \max(\Delta_t, 0)$, baisses $L_t = \max(-\Delta_t, 0)$ ; moyennes de Wilder ($\alpha = 1/n$, amorcées par la moyenne des $n$ premières) $\bar G$, $\bar L$ ; $RS = \bar G / \bar L$ ; $RSI = 100 - \frac{100}{1 + RS}$ (100 sans aucune baisse). Lecture : au-dessus de 70, surachat ; au-dessous de 30, survente.
- **Exemple calculé à la main (n = 3) :** variations $+1, +1, -1, +2, -1$ ; $\bar G = 2/3$, $\bar L = 1/3$, $RS = 2$ → **66,667** ; $\bar G = (2/3 \times 2 + 2)/3 = 1{,}1111$, $\bar L = 0{,}2222$, $RS = 5$ → **83,333** ; $\bar G = 0{,}7407$, $\bar L = 0{,}4815$ → **60,606**.
- **Source :** J. W. Wilder, *New Concepts in Technical Trading Systems*, 1978.
- **Test :** `TestRelativeStrengthIndex`, propriété « le RSI reste entre 0 et 100 »

### F-ANA-03 — MACD, signal et histogramme

- **Exigences :** ANA-01.
- **Définition :** $\text{MACD} = \text{EMA}_{rapide} - \text{EMA}_{lente}$ ; signal $= \text{EMA}_{s}(\text{MACD})$ ; histogramme $= \text{MACD} - \text{signal}$. Réglage usuel (12, 26, 9).
- **Exemple calculé à la main (2, 3, 2) :** EMA 2 : 10,5 ; 11,5 ; 11,1667 ; 12,3889 ; 12,1296 — EMA 3 : 11 ; 11 ; 12 ; 12 → MACD **0,5 ; 0,1667 ; 0,3889 ; 0,1296** ; signal **0,3333 ; 0,3704 ; 0,2099** ; dernier histogramme $0{,}1296 - 0{,}2099 = $ **−0,0802**.
- **Source :** G. Appel, *Technical Analysis: Power Tools for Active Investors*, 2005.
- **Test :** `TestMacd`

### F-ANA-04 — Bandes de Bollinger

- **Exigences :** ANA-01.
- **Définition :** milieu $= \text{SMA}_n$ ; bandes $= \text{SMA}_n \pm k\,\sigma_n$, avec $\sigma_n$ l'écart-type **de la population** des $n$ dernières clôtures (convention de Bollinger). Réglage usuel (20, 2).
- **Exemple calculé à la main (3, 2) :** 10, 11, 12 : moyenne **11**, $\sigma = \sqrt{2/3} = 0{,}8165$ → haute **12,633**, basse **9,367**.
- **Source :** J. Bollinger, *Bollinger on Bollinger Bands*, 2001.
- **Test :** `TestBollinger`, propriété « bande basse ≤ milieu ≤ bande haute »

### F-ANA-05 — Étendue vraie et ATR de Wilder

- **Exigences :** ANA-01.
- **Définition :** $TR_t = \max(H_t - L_t,\ |H_t - C_{t-1}|,\ |L_t - C_{t-1}|)$ (le premier jour : $H - L$) ; $ATR_n$ = moyenne de Wilder des $TR$. Dans l'unité du prix.
- **Exemple calculé à la main (n = 3) :** $H = 11, 12, 13, 12{,}5, 14$ ; $L = 9, 10, 11, 10{,}5, 11$ ; $C = 10, 11, 12, 11, 13$ → $TR = 2, 2, 2, 2, 3$ (dernier jour : $\max(3, |14-11|, |11-11|) = 3$) ; ATR **2** ; **2** ; $(2 \times 2 + 3)/3 = $ **2,3333**.
- **Source :** J. W. Wilder, 1978.
- **Test :** `TestAverageTrueRange`

### F-ANA-06 — PER (cours / bénéfice par action dilué)

- **Exigences :** ANA-02 (actions : BPA, PER).
- **Définition :** $\text{PER} = P / \text{BPA}_{\text{dilué}}$, les deux dans la même devise ; arrondi à 4 décimales (au dixième à l'écran). Sans bénéfice ($\text{BPA} \le 0$), pas de PER.
- **Devise :** quand les comptes ne sont pas publiés dans la devise du cours, le BPA est converti au cours **du moment** de la paire qui relie les deux devises : une paire $B/Q$ cotée $x$ vaut $x$ unités de $Q$ pour 1 unité de $B$ ; un montant en $Q$ vaut donc $m / x$ en $B$. La paire et son cours sont renvoyés avec la fiche (traçabilité, CLAUDE.md §9).
- **Exemples calculés à la main :**
  - Coca-Cola 2025, BPA dilué 3,04 USD, cours 70,00 USD : $70 / 3{,}04 = $ **23,0263** ;
  - TotalEnergies 2025, BPA dilué 5,78 USD, cours 55,00 EUR, EUR/USD à 1,1650 : $5{,}78 / 1{,}1650 = 4{,}961\,373$ EUR, puis $55 / 4{,}961\,373 = $ **11,0856**.
- **Limite :** le BPA est celui publié, opérations abandonnées comprises (Sanofi 2025 : 6,37 EUR dont 2,34 EUR de la cession d'Opella). Ni retraitement ni BPA « courant ».
- **Hors rejeu :** un cours rejoué (2008, par exemple) n'est pas rapporté aux comptes de 2025 : la fiche l'explique et ne calcule pas le PER.
- **Test :** `TestPriceEarningsRatio`, `TestConversion` ; `test_fundamentals_integration.py`.

### F-ANA-07 — Rendement du dividende

- **Définition :** $\text{dividende par action} / P$, décimal (0,0291 = 2,91 %), même règle de devise que F-ANA-06.
- **Nature du dividende :** chaque société balise un dividende différent, affiché tel quel : *versé* pendant l'exercice (Coca-Cola, IBM, Sanofi), *déclaré* pendant l'exercice (JPMorgan Chase), *proposé* au titre de l'exercice (TotalEnergies, Airbus).
- **Exemple calculé à la main :** Coca-Cola, 2,04 USD versés en 2025, cours 70,00 USD : $2{,}04 / 70 = 0{,}029\,14$ → **0,0291**.
- **Test :** `test_the_dividend_yield_is_the_dividend_over_the_price`.

### F-ANA-08 — Dette nette et endettement

- **Définition :** dette nette $=$ dette financière $-$ trésorerie ; endettement $=$ dette nette $/$ capitaux propres part du groupe. Négative : la société a plus de trésorerie que de dette. Sans capitaux propres positifs, pas d'endettement.
- **Dette financière :** somme des concepts XBRL de la société (emprunts à court et à long terme ; `fundamentals_sources.py`). Ni dettes locatives séparées, ni placements financiers déduits : la définition est simple et identique pour tous, elle peut différer du « gearing » publié par la société.
- **Exemple calculé à la main :** Coca-Cola fin 2025 (millions d'USD) : $1\,551 + 1\,822 + 42\,119 = 45\,492$ ; $45\,492 - 10\,270 = 35\,222$ ; $35\,222 / 32\,169 = $ **1,0949** (109,49 %).
- **Test :** `TestDebt`.

### F-ANA-09 — Levier d'une banque

- **Définition :** total de l'actif $/$ capitaux propres. Pour une banque, les dettes (dépôts, financements) sont l'activité elle-même : la dette nette n'a pas de sens ; on mesure combien d'actifs chaque unité de fonds propres porte.
- **Exemple calculé à la main :** JPMorgan Chase fin 2025 (millions d'USD) : $4\,424\,900 / 362\,438 = $ **12,2087**.
- **Test :** `TestDebt::test_a_bank_is_measured_by_its_leverage`.

### F-ANA-10 — Croissance sur un an

- **Définition :** `simpleReturn` $= X_t / X_{t-1} - 1$ pour les flux de l'exercice (chiffre d'affaires, résultat, BPA, dividende), même devise ; pas de croissance depuis une perte ($X_{t-1} \le 0$).
- **Exemple calculé à la main :** Coca-Cola, chiffre d'affaires 47 941 puis 47 061 (millions d'USD) en 2024 : $47\,941 / 47\,061 - 1 = $ **0,0187** (+1,87 %).
- **Test :** `TestGrowth`.

### F-ANA-11 — Rendement actuariel d'une obligation

- **Exigences :** ANA-02 (obligations : coupon, maturité, rendement actuariel, notation).
- **Définition :** le taux annuel $y$ tel que les flux restants $F_i$ (coupons, puis coupon et nominal à l'échéance), actualisés au taux annuel, redonnent le **prix plein** (prix coté + coupon couru, F-MKT-06) :

  $$ \sum_i F_i \,(1 + y)^{-t_i} = P_{\text{coté}} + CC, \qquad t_i = \text{jours}/365 $$

  C'est le rendement par an d'un achat à ce prix gardé jusqu'à l'échéance, coupons réinvestis au même taux (convention française du « taux actuariel », capitalisation annuelle).
- **Calcul :** le prix baisse quand le taux monte (fonction décroissante) : recherche par dichotomie entre $-50\,\%$ et $+100\,\%$, jusqu'à un écart de $10^{-12}$. Obligation échue ou prix hors de ces bornes : pas de rendement.
- **Date de règlement :** celle du marché ; pendant un rejeu, la date rejouée (prix et échéance restante de la même époque).
- **Exemples calculés à la main :**
  - coupon annuel de 4 %, échéance dans 2 ans pile, prix 98 un jour de coupon : $4/(1+y) + 104/(1+y)^2 = 98$. Avec $v = 1/(1+y)$ : $104 v^2 + 4 v - 98 = 0$, $v = (-4 + \sqrt{40\,784}) / 208 = 0{,}951\,685$, d'où $y = $ **5,0768 %** ;
  - au pair (prix 100), même obligation : $y = $ **4 %** (le coupon) ;
  - coupon de 4,25 % payé en deux fois, au pair : $(1 + 0{,}0425/2)^2 - 1 = $ **4,2952 %** par an (les demi-coupons réinvestis rapportent).
- **Lecture :** sous le pair, le rendement dépasse le coupon (le gain au remboursement s'ajoute) ; au-dessus du pair, il est plus faible.
- **Test :** `TestYieldToMaturity` ; `test_fundamentals_integration.py` (date rejouée).

### F-ANA-12 — Chiffres d'une période de bougies

- **Exigences :** UI-07, EXT-226 (graphique « Évolution du cours » de Marchés) ; la même variation que la phrase « À retenir » du graphique de la fiche d'un instrument.
- **Définition :** sur les bougies affichées $1..n$ : dernière clôture $C_n$ ; plus haut $\max_k H_k$ ; plus bas $\min_k L_k$ ; variation simple $r = C_n / O_1 - 1$ (0 si $O_1 = 0$).
- **Hypothèses et limites :** des bougies d'une seule source et d'une seule devise (celles que sert le moteur de marché pour l'instrument) ; calcul d'affichage en `number` (float64), arrondi à l'écriture au pas de cotation de l'instrument.
- **Exemple calculé à la main :** bougies $(O, H, L, C) = (100, 105, 95, 102)$ puis $(102, 115, 101, 110)$ : dernière clôture **110**, plus haut **115**, plus bas **95**, variation $110 / 100 - 1 = $ **+10 %**.
- **Implémentation :** `apps/web/src/features/markets/utils/chart-data.ts::periodFiguresOf` (reprise par `chartTakeaway`).
- **Test :** `chart-data.test.ts` (« periodFiguresOf (F-ANA-12, EXT-226) ») — reproduit l'exemple.
- **Affichage :** « Dernière clôture », « Plus haut », « Plus bas » avec la devise ; « Variation » signée avec flèche, sous le graphique.

## Macroéconomie (F-MAC)

### F-MAC-01 — Indicateur macroéconomique : taux décimal et écart avec le chiffre précédent

- **Exigences :** UI-06 (indicateurs macroéconomiques), ANA-02 (devises : taux directeurs et inflation des deux pays).
- **Définition :** les sources publient un pourcentage $p$ ; le code garde le taux décimal $x = p / 100$, arrondi à 8 décimales (6 en pourcentage, la précision des sources). L'écart avec le chiffre de la période précédente est
  $$ \Delta = x_t - x_{t-1} $$
  arrondi à 8 décimales. À l'écran, $\Delta \times 100$ s'écrit en **points de pourcentage** (« pt »), au centième pour un taux directeur, au dixième sinon. Un écart qui s'affiche $0{,}0$ est « stable » (flèche horizontale).
- **Pourquoi des points et pas un pourcentage ?** Un taux qui passe de 3,625 % à 3,875 % monte de **0,25 point**, mais de $0{,}25 / 3{,}625 = 6{,}9\,\%$ en variation relative : deux nombres très différents. Les banques centrales et la presse financière parlent en points.
- **Exemple calculé à la main :**
  - taux directeur américain (BRI, fin août et fin septembre 2026) : $x_{t-1} = 3{,}625 / 100 = 0{,}03625$ ; $x_t = 0{,}03875$ ; $\Delta = 0{,}0025$, affiché **+0,25 pt** ;
  - inflation de la zone euro (juillet et août 2026) : $0{,}03248577 - 0{,}02942874 = 0{,}00305703$, affiché **+0,3 pt** (et non $0{,}0030570300000000006$ : l'arrondi retire le bruit de la virgule flottante) ;
  - chômage suisse (T1 et T2 2026) : $0{,}05032409 - 0{,}05066556 = -0{,}00034147$, soit $-0{,}034$ point, affiché **0,0 pt**, tendance stable ;
  - taux négatif : $-0{,}75\,\%$ (taux directeur suisse de 2015 à 2022) → $-0{,}0075$.
- **Taux directeur relevé chaque jour (étape 3, ADR-014 D5) :**
  - pour les États-Unis, le FOMC fixe une **fourchette** ; comme la BRI, Floorlight en garde le milieu : fourchette de 3,75 à 4,00 % le 27/10/2026, soit $(3{,}75 + 4{,}00) / 2 = 3{,}875\,\%$ ;
  - ce chiffre complète le mois en cours (« oct. 2026, au 27/10/2026 ») ; un mois clos publié par la BRI le remplace ;
  - test : `test_official_indicators.py::test_the_fed_rate_is_the_middle_of_the_target_range_for_the_current_month`.
- **Source :** définitions des séries de la BRI (`WS_CBPOL`, `WS_LONG_CPI`), de l'OCDE et de la BCE (ADR-007 D14) ; Fed de New York (EFFR et fourchette cible), BCT, INS (glissement annuel de l'indice des prix, ligne « Ensemble »), Banque mondiale (`NY.GDP.MKTP.KD.ZG`, `SL.UEM.TOTL.ZS`) (ADR-014 D5).
- **Implémentation :** `services/market-engine/app/domain/macro.py::rate_from_percent`, `MacroReading.change` ; `apps/web/src/features/markets/utils/macro.ts::formatPointChange`, `macroTrend`.
- **Tests :** `tests/domain/test_macro.py` (`test_a_published_percentage_becomes_a_decimal_rate`, `test_the_change_is_the_difference_of_the_rates`, `test_a_change_is_rounded_like_the_stored_values`) ; `macro.test.ts` (« écrit l'écart décimal en points de pourcentage »).
- **Affichage :** carte « Indicateurs macroéconomiques » de la page Marchés (badge « Statistique officielle »).

### F-MAC-02 — Écart de taux entre deux zones

- **Exigences :** ANA-02 (devises : taux directeurs et inflation des deux pays).
- **Définition :** pour une paire $B/Q$ : écart $= x_B - x_Q$ (taux directeur, puis inflation), décimal comme les taux, affiché en points (F-MAC-01). À risque égal, l'argent va vers la devise la mieux rémunérée : c'est le principe du « portage » (*carry trade*), qui soutient souvent la devise au taux le plus haut ; l'écart d'inflation, lui, use le pouvoir d'achat de la devise la plus inflationniste.
- **Exemple calculé à la main :** EUR/USD fin septembre 2026 : $0{,}025 - 0{,}03875 = $ **-0,01375**, affiché **-1,38 pt** (la moitié s'éloigne de zéro, comme pour +1,375 → +1,38).
- **Test :** `test_fundamentals_integration.py::test_a_currency_pair_compares_the_two_zones` ; `macro.test.ts` (arrondi des écarts négatifs), `fundamentals.test.ts`.

## Trading (F-TRD)

### F-TRD-01 — Taux de change : paire directe, inverse ou croisée par le dollar

- **Exigences :** TRD-04 (conversions de devises tracées), ADR-012 D2.
- **Définition :** le prix d'une paire $B/Q$ du catalogue (symbole `BQ`, ex. `EURUSD`) vaut le nombre d'unités de $Q$ pour 1 unité de $B$. Le taux $x_{A \to C}$ (unités de $C$ pour 1 unité de $A$) est cherché dans cet ordre :

  $$ x_{A \to A} = 1, \qquad x_{A \to C} = P_{AC}, \qquad x_{A \to C} = \frac{1}{P_{CA}}, \qquad x_{A \to C} = x_{A \to \mathrm{USD}} \times x_{\mathrm{USD} \to C} $$

  10 décimales, arrondi au plus proche pair (`HALF_EVEN`). Un taux croisé garde la source **la moins fiable** de ses deux paires (un taux simulé reste « Simulé ») et l'heure de la **plus ancienne** des deux cotations.
- **Hypothèses et limites :** pas d'écart acheteur / vendeur sur le change dans cette tranche (le modèle d'exécution de la tranche C2 l'ajoute) ; toutes les devises du catalogue ont une paire face au dollar ; sans cotation reçue, le taux est inconnu et la conversion est refusée.
- **Source :** convention de cotation des paires du marché des changes (devise de base / devise de cotation, codes ISO 4217) ; le taux croisé par une devise commune, le dollar, est la pratique de place pour deux devises peu échangées entre elles.
- **Exemple calculé à la main :** EUR/USD = 1,113 et USD/TND = 2,9997. USD → EUR $= 1 / 1{,}113 = $ **0,898 472 596 6** ; EUR → TND (sans paire directe) $= 1{,}113 \times 2{,}9997 = $ **3,338 666 1**, daté de la cotation la plus ancienne ; EUR → JPY avec USD/JPY = 157,888 simulé : $1{,}113 \times 157{,}888 = $ **175,729 344**, étiqueté « Simulé ».
- **Implémentation :** `core-api market/domain/CurrencyCrossing.java#rate` ; `market/application/QuoteExchangeRates.java` (taux lus dans le cache des cotations)
- **Test :** `CurrencyCrossingTest` (même devise, directe, inverse, croisée, simulée, inconnue)

### F-TRD-02 — Valeur totale et gain depuis le début

- **Exigences :** TRD-04, UI-03.
- **Définition :** en devise de référence,

  $$ V = L + I, \qquad G = V - K, \qquad g = \frac{G}{K} $$

  avec $L$ les liquidités, $I = \sum q_k \times \text{dernier cours}_k \times \text{taux}_k$ la valeur investie (positions ouvertes au dernier cours, converties par F-TRD-01 ; sans cours ou sans taux, une position compte pour sa base de coût et la valeur est dite « estimée »), $K$ le capital initial, $G$ le gain depuis le début (réalisé + latent, frais déduits) et $g$ ce gain en part du capital (un `simpleReturn`). Après une réinitialisation, $L = K$ et $I = 0$ : $G$ repart de zéro.
- **Hypothèses et limites :** pas d'apport ni de retrait d'argent en cours de route : $g$ est donc aussi le rendement depuis l'ouverture. Les rendements sur période et la comparaison à un indice (UI-05) viendront avec la courbe de valeur.
- **Source :** CFA Institute, *Global Investment Performance Standards* (GIPS), 2020 — rendement simple d'un portefeuille sans flux externe.
- **Exemple calculé à la main :** $L = 40\,000$ USD, $I = 61\,500$ USD, $K = 100\,000$ USD : $V = $ **101 500 USD**, $G = $ **+1 500 USD**, $g = $ **+1,5 %**. Portefeuille tombé à 82 000 USD : $G = $ **−18 000 USD**, $g = $ **−18,0 %**.
- **Implémentation :** `core-api portfolio/application/PortfolioSummary.java` ; interface `features/portfolios/utils/performance.ts::profitRatio`, `cashShare`
- **Test :** `PortfolioApiIntegrationTest` (capital, liquidités, valeur totale, gain nul à l'ouverture) ; `PortfoliosPage.test.tsx` (+1 500,00 USD, +1,5 %), `PortfolioPage.test.tsx` (−18 000,00 USD, −18,0 %)

### F-TRD-03 — Arrondi d'un montant aux décimales de sa devise

- **Exigences :** TRD-04 ; CLAUDE.md §9 (argent en `BigDecimal`, `HALF_EVEN`).
- **Définition :** un montant en devise $D$ est arrondi à $d(D)$ décimales, celles de la norme ISO 4217 : $d = 0$ pour le yen (JPY), $d = 3$ pour le dinar tunisien (TND, le millime), $d = 2$ pour USD, EUR, GBP et CHF. Arrondi au plus proche ; à égalité, vers le chiffre pair (arrondi « du banquier »), qui n'introduit pas de biais sur une longue suite d'opérations.
- **Hypothèses et limites :** la base garde 8 décimales (`NUMERIC(24, 8)`) ; le montant est arrondi à chaque écriture et relu aux décimales de sa devise.
- **Source :** ISO 4217:2015, colonne « minor unit » ; IEEE 754-2019, §4.3.1 (*roundTiesToEven*).
- **Exemple calculé à la main :** 2 500,505 USD → **2 500,50** (0 est pair) ; 2 500,515 USD → **2 500,52** ; 1 000 000,5 JPY → **1 000 000** ; 1 000 001,5 JPY → **1 000 002** ; 9,7505 TND → **9,750**.
- **Implémentation :** `core-api portfolio/domain/ReferenceCurrency.java#round`, `#minorUnits` ; interface `shared/i18n/currencies.ts::MINOR_UNITS`, `formatAmount`
- **Test :** `ReferenceCurrencyTest` ; `PortfolioApiIntegrationTest#amountsKeepTheDecimalsOfTheirCurrency`

### F-TRD-04 — Prix acheteur et vendeur : la fourchette

- **Exigences :** TRD-02 (spread acheteur / vendeur), ADR-002 D7.
- **Définition :** autour du dernier prix $m$ (milieu de fourchette), avec une fourchette complète $s$ en points de base ($1\ \text{pb} = 0{,}0001$) :

  $$ \text{bid} = m \left(1 - \frac{s}{2 \times 10\,000}\right), \qquad \text{ask} = m \left(1 + \frac{s}{2 \times 10\,000}\right) $$

  On achète à l'ask, on vend au bid ; le coût de la demi-fourchette est $q \times |\text{ask ou bid} - m|$.
- **Hypothèses et limites :** fourchette fixe par classe d'actif, réglable par l'administrateur (`execution_parameters`, ADM-06) ; elle ne s'élargit pas avec la volatilité ni à l'ouverture. Valeurs de départ (ordres de grandeur pédagogiques) : actions 5 pb, obligations 4 pb, matières premières 5 pb, devises 2 pb.
- **Source :** définition usuelle du *bid-ask spread* (cotation acheteur / vendeur d'un teneur de marché).
- **Exemple calculé à la main :** $m = 250$ USD, $s = 5$ pb : demi-fourchette $250 \times 0{,}00025 = 0{,}0625$ ; bid **249,9375**, ask **250,0625** ; pour 400 titres, **25 USD** de coût de fourchette.
- **Implémentation :** `libs/execution-model/src/floorlight_execution_model/costs.py::bid_and_ask`
- **Test :** `test_costs.py::test_the_spread_is_split_on_both_sides_of_the_last_price` ; `test_execution.py::TestMarketOrders` (25 USD)

### F-TRD-05 — Glissement : impact de la taille en racine carrée

- **Exigences :** TRD-02 (slippage selon la taille de l'ordre et la liquidité).
- **Définition :** pour une quantité exécutée $q$, un volume quotidien moyen $V$ et une volatilité annuelle $\sigma$ :

  $$ \sigma_j = \frac{\sigma}{\sqrt{252}}, \qquad i = \min\left(k\, \sigma_j \sqrt{\frac{q}{V}},\ 5\ \%\right) $$

  Prix d'achat $= \text{ask} \times (1 + i)$, prix de vente $= \text{bid} \times (1 - i)$, puis arrondi au pas de cotation **contre le client** (vers le haut à l'achat, vers le bas à la vente, jamais sous un pas). L'impact croît comme la racine carrée de la part du volume : 4 fois plus gros, 2 fois plus d'impact.
- **Hypothèses et limites :** $k$ réglable par classe d'actif (0,5 ; 0,3 pour les devises) ; $V$ et $\sigma$ de l'instrument (paramètres de simulation), sinon ceux de sa classe (devises et obligations n'ont pas de volume publié) ; impact plafonné à 5 % ; pas d'impact temporaire ni de reprise du prix après l'ordre.
- **Source :** R. Almgren, C. Thum, E. Hauptmann, H. Li, « Direct Estimation of Equity Market Impact », *Risk*, 2005 (loi en racine carrée).
- **Exemple calculé à la main :** Apple, $\sigma = 0{,}24$, $V = 41\,000\,000$, $q = 400$, $k = 0{,}5$ : $\sigma_j = 0{,}24 / 15{,}8745 = 0{,}015\,118\,6$ ; $\sqrt{400 / 41\,000\,000} = 0{,}003\,123\,5$ ; $i = 0{,}5 \times 0{,}015\,118\,6 \times 0{,}003\,123\,5 = $ **0,000 023 6** ; $250{,}0625 \times 1{,}000\,023\,6 = 250{,}068\,4$ → **250,07 USD** ; glissement et arrondi : $400 \times 0{,}0075 = $ **3 USD**. Euro/dollar vendu : bid 1,112 888 7, $i = 0{,}000\,004\,8$ → 1,112 883 4 → **1,1128**.
- **Implémentation :** `costs.py::daily_volatility`, `market_impact`, `round_to_tick_against_trader`
- **Test :** `test_costs.py::test_the_impact_grows_with_the_square_root_of_the_size`, `test_the_impact_is_capped_at_five_percent`, `test_prices_are_rounded_to_the_tick_against_the_trader` ; `test_execution.py` (250,07 USD ; 1,1128) ; `test_executions_integration.py` (par l'API interne)

### F-TRD-06 — Frais de courtage

- **Exigences :** TRD-02 (frais de courtage).
- **Définition :** $f = \text{montant} \times c / 10\,000$, avec $c$ en points de base et montant $= \text{prix} \times q$, dans la devise de cotation, à 8 décimales (arrondi au plus proche pair) ; converti ensuite dans la devise du portefeuille (F-TRD-01, F-TRD-03).
- **Hypothèses et limites :** pas de minimum par ordre ; 10 pb pour les actions, 5 pb pour les obligations et matières premières, 0 pour les devises (leur coût est dans la fourchette).
- **Source :** grilles tarifaires de courtage en pourcentage du montant (ordre de grandeur des courtiers en ligne).
- **Exemple calculé à la main :** 400 × 250,07 = 100 028 USD ; 10 pb : **100,028 USD** ; dans un portefeuille en euros avec 1 EUR = 1,10 USD, 1 USD de frais = **0,91 EUR**.
- **Implémentation :** `costs.py::commission` ; conversion `core-api PortfolioLedgerService` (ligne « Frais » du journal)
- **Test :** `test_costs.py::test_the_commission_is_a_share_of_the_amount` ; `OrderApiIntegrationTest#theProfitOfARoundTripIncludesTheCurrencyEffect` (0,91 EUR)

### F-TRD-07 — Exécution partielle, limite et déclenchement d'un stop

- **Exigences :** TRD-01 (types d'ordres), TRD-02 (exécution partielle possible, horaires de séance).
- **Définition :**
  - **Séance :** place fermée → aucun calcul, l'ordre attend (`MARKET_CLOSED`, ADR-012 D4).
  - **Stop :** un stop d'achat se déclenche quand $m \ge$ seuil, un stop de vente quand $m \le$ seuil ; il devient alors un ordre au marché (stop) ou à cours limité (stop-limite), et le reste.
  - **Limite :** un achat limité à $L$ attend tant que $\text{ask} > L$ ; exécuté, son prix est $\min(\text{prix}, L)$ (jamais au-delà de la limite) ; symétrique à la vente ($\text{bid} \ge L$, prix $\max(\text{prix}, L)$).
  - **Quantité :** en un passage, au plus $\lfloor p\,V / \text{lot} \rfloor \times \text{lot}$ (au moins un lot), avec $p$ la part du volume quotidien ($5\ \%$) ; le reste attend le prix suivant (`PARTIALLY_FILLED`).
- **Hypothèses et limites :** pas de vrai carnet : celui qu'on montre se déduit du modèle (F-TRD-14) et ne contient pas les ordres des autres ; un passage par prix reçu, au plus un à la fois par instrument (core-api, `PendingOrders`) ; la vente à découvert est refusée par core-api (ADR-012 D1), pas par le modèle.
- **Source :** définitions des ordres au marché, à cours limité, stop et stop-limite des places de cotation (ex. règles de négociation d'Euronext).
- **Exemple calculé à la main :** action peu échangée, $V = 20\,000$ : 5 % = **1 000** titres par passage ; un ordre de 3 000 en exécute 1 000 (impact $0{,}5 \times 0{,}0126 \times \sqrt{0{,}05} = 0{,}001\,41$ ; $10{,}0025 \times 1{,}001\,41 = 10{,}0166$ → **10,02 TND**), 2 000 attendent. Achat limité à 250,20 USD de 4 000 000 Apple : 2 050 000 exécutables, prix calculé 250,49 ramené à **250,20**. Stop de vente à 245 : attend à 250, se déclenche à 244,90 (vendu **244,83**).
- **Implémentation :** `costs.py::fillable_quantity` ; `execution.py::simulate_execution`, `is_stop_reached`
- **Test :** `test_execution.py::TestLimitOrders`, `TestStopOrders`, `test_a_large_order_on_an_illiquid_share_is_executed_in_part`, `test_an_execution_always_costs_the_client_something` (propriété : on n'achète jamais sous le dernier prix, on ne vend jamais au-dessus, quantité exécutée entre 0 et la quantité demandée) ; `PendingOrdersIntegrationTest`

### F-TRD-08 — Prix moyen pondéré d'une position

- **Exigences :** UI-04 (prix moyen), TRD-03.
- **Définition :** quand la position grandit, $\bar P' = \dfrac{|Q|\,\bar P + |q|\,p}{|Q| + |q|}$, sans les frais (10 décimales, arrondi au plus proche pair) ; quand elle diminue, $\bar P$ ne change pas. Le prix de sortie moyen des quantités fermées se calcule de la même façon.
- **Hypothèses et limites :** une position par instrument et par portefeuille ; elle se ferme quand sa quantité revient à zéro, une nouvelle s'ouvre au rachat (historique des positions fermées, UI-04).
- **Source :** méthode du coût moyen pondéré (normes comptables, ex. IAS 2 pour la méthode du coût moyen).
- **Exemple calculé à la main :** 10 à 100 USD puis 10 à 120 USD : $(1\,000 + 1\,200) / 20 = $ **110 USD** ; ventes de 5 à 130 puis de 15 à 90 : prix de sortie moyen $(650 + 1\,350) / 20 = $ **100 USD**.
- **Implémentation :** `core-api portfolio/domain/Position.java#apply`, `#grow`
- **Test :** `PositionTest$ALongPosition#twoBuysAverageThePriceAndAddTheirCostWithFees`, `#sellingEverythingClosesThePositionWithItsTotalResult`

### F-TRD-09 — Base de coût et P&L réalisé (quantités signées)

- **Exigences :** UI-04 (P&L réalisé), TRD-03, TRD-04 (devises) ; ADR-012 D1 (domaine prêt pour la vente à découvert).
- **Définition :** en devise du portefeuille, avec la quantité signée $Q$ (positive = acheteuse) et le flux de liquidités d'une exécution $F$ ($-(\text{montant} + \text{frais})$ à l'achat, $+(\text{montant} - \text{frais})$ à la vente, montants convertis au taux du moment) :
  - la position grandit : base de coût $C' = C - F$ ;
  - elle diminue de $c = \min(|q|, |Q|)$ : part libérée $C_c = C \times c / |Q|$ (toute la base si $c = |Q|$), part du flux $F_c = F \times c / |q|$, **P&L réalisé** $R = F_c - C_c$, puis $C' = C - C_c$ ;
  - si $|q| > |Q|$, la position se ferme et le reste ouvre une position de sens contraire, avec sa part du montant et des frais.

  Le P&L réalisé comprend donc les frais et l'**effet de change** entre l'achat et la vente.
- **Hypothèses et limites :** montants arrondis aux décimales de la devise (F-TRD-03) à chaque étape ; une position entièrement fermée libère exactement sa base. La vente à découvert reste fermée en Phase 4 : refus explicite (`SHORT_SELLING_NOT_OPEN`) avant tout calcul.
- **Source :** méthode du coût moyen pondéré appliquée au résultat de cession ; convention des quantités signées des systèmes de tenue de position.
- **Exemple calculé à la main :** en dollars : achats 10 à 100 (frais 1) et 10 à 120 (frais 1,20) → $C = 1\,001 + 1\,201{,}20 = 2\,202{,}20$ ; vente de 5 à 130 (frais 0,65) → $F_c = 649{,}35$, $C_c = 2\,202{,}20 \times 5/20 = 550{,}55$, $R = $ **+98,80** ; vente de 15 à 90 (frais 1,35) → $F_c = 1\,348{,}65$, $C_c = 1\,651{,}65$, $R = $ **−303,00** ; total **−204,20 USD** = liquidités reçues − payées. Vente à découvert (domaine prêt) : vendre 10 à 100 (frais 1) puis racheter à 90 (frais 0,90) → $R = -900{,}90 - (-999) = $ **+98,10**. En euros, Apple en dollars : achat de 10 à 100 USD (frais 1 USD) avec 1 EUR = 1,10 USD → 909,09 + 0,91 = **910,00 EUR** ; revente de 10 à 110 USD (frais 1,10 USD) avec 1 EUR = 1,00 USD → $1\,100 - 1{,}10 = 1\,098{,}90$ EUR ; $R = $ **+188,90 EUR**, effet de change compris.
- **Implémentation :** `core-api portfolio/domain/Position.java#apply`, `Trade#cashFlow` ; conversion et journal `portfolio/application/PortfolioLedgerService.java`
- **Test :** `PositionTest` (achats, vente partielle, fermeture, rachat d'une vente à découvert, retournement) ; `OrderApiIntegrationTest#theProfitOfARoundTripIncludesTheCurrencyEffect` (+188,90 EUR), `#theOpenPositionIsValuedAtTheLastPriceConverted`

### F-TRD-10 — Répartition par classe d'actifs et par devise d'exposition

- **Exigences :** UI-03 (répartition par classe d'actif et par devise).
- **Définition :** avec $v_k$ la valeur du moment de chaque position (F-TRD-02 ; sa base de coût si un cours ou un taux manque) et $L$ les liquidités, $V = L + \sum_k v_k$, et la part d'un groupe $G$ :

  $$ w_G = \frac{\sum_{k \in G} v_k}{V} \quad (\text{4 décimales, arrondi au plus proche pair}) $$

  Groupes : par **classe d'actifs** (les liquidités forment leur propre part, « Liquidités ») ; par **devise d'exposition** — la devise de cotation, sauf pour une paire de devises, où l'on détient la **devise de base** (acheter EUR/USD, c'est détenir des euros) ; les liquidités comptent dans la devise du portefeuille.
- **Hypothèses et limites :** une obligation ou une matière première expose à sa devise de cotation ; pas de décomposition plus fine (pays, secteur).
- **Source :** définition usuelle de l'allocation d'actifs et de l'exposition de change d'un portefeuille.
- **Exemple calculé à la main :** 10 000 USD ; achats de 10 Apple à 100 USD (1 000), de 1 000 EUR/USD à 1,10 (1 100 USD) et de 10 Airbus à 100 EUR (1 100 USD) ; liquidités 6 800. Par classe : liquidités **68 %**, actions 2 100 → **21 %**, devises **11 %**. Par devise : USD 6 800 + 1 000 = 7 800 → **78 %** ; EUR 1 100 + 1 100 = 2 200 → **22 %**.
- **Implémentation :** `core-api portfolio/application/PortfolioValuation.java#allocate`, `#exposureCurrency`
- **Test :** `PositionsApiIntegrationTest#theAllocationSplitsTheValueByAssetClassAndByCurrency`, `#aPortfolioWithoutPositionIsAllCash` ; `PortfolioPage.test.tsx` (affichage) ; parcours réel `positions.spec.ts`

### F-TRD-11 — P&L latent d'une position, en montant et en pourcentage

- **Exigences :** UI-04 (P&L latent, montant et %).
- **Définition :** $U = v - C$ (valeur du moment moins base de coût, frais d'achat compris, F-TRD-09) et $u = U / |C|$ (6 décimales, arrondi au plus proche pair) ; vide sans cours ou sans taux. Pour une position vendeuse, $C < 0$ et $v < 0$ : $U$ est positif quand le cours baisse.
- **Hypothèses et limites :** le P&L latent n'est pas réalisé : il bouge avec chaque cours ; les frais de la vente future ne sont pas déduits d'avance.
- **Source :** définition usuelle du résultat latent (*unrealized P&L*).
- **Exemple calculé à la main :** 10 actions achetées 100 USD sans frais ($C = 1\,000$), dernier cours 112 : $v = 1\,120$, $U = $ **+120 USD**, $u = 120 / 1\,000 = $ **+12 %**. En euros, 10 Apple achetées 909,09 EUR, dernier cours 121 USD avec 1 EUR = 1,10 USD : $v = 10 \times 121 / 1{,}10 = 1\,100{,}00$ EUR, $U = $ **+190,91 EUR**.
- **Démonstration de la page d'accueil** (chapitre 02 « L'ordre », ADR-015) : un achat dans un portefeuille de 100 000 USD sans position, tenu de la même façon (F-TRD-03, F-TRD-09, F-TRD-11). Exemple : 100 actions à 100 USD exécutées à 100,03 (fourchette 5 pb, impact, frais 10 pb) : base de coût 10 003 + 10,003 = 10 013,003 → **10 013,00** ; liquidités 100 000 − 10 013,00 = **89 987,00** ; valeur 100 × 100 = 10 000,00 ; P&L latent dès l'achat **−13,00 USD**, le coût de passage de l'ordre.
- **Implémentation :** `core-api portfolio/application/PortfolioValuation.java#value` ; `PositionView.java#unrealizedPnlRatio` ; démonstration `market-engine app/services/public_demo_service.py::_portfolio_after`
- **Test :** `PositionsApiIntegrationTest#anOpenPositionShowsItsLastPriceAndItsUnrealizedResultInPercent` ; `OrderApiIntegrationTest#theOpenPositionIsValuedAtTheLastPriceConverted` ; `test_public_demo_integration.py::test_the_demo_portfolio_is_kept_like_a_real_one`

### F-TRD-12 — Stop-loss, take-profit et stop suiveur : seuils et déclenchement

- **Exigences :** RSK-03 (stop-loss, take-profit, stop suiveur), TRD-03 (gestion des positions), UI-04 (SL/TP affichés).
- **Définition :** pour une position acheteuse (ADR-012 D1), à chaque nouveau dernier cours $P$ :
  - stop suiveur de part $p$ ($0{,}1\,\% \le p \le 50\,\%$) : le plus haut $H$ monte d'abord, $H \leftarrow \max(H, P)$, puis

    $$ S_{\text{suiveur}} = H \times (1 - p) \quad (\text{10 décimales, arrondi au plus proche pair}) $$

  - déclenchement, dans cet ordre de priorité : **stop-loss** si $P \le S$, puis **stop suiveur** si $P \le S_{\text{suiveur}}$, puis **take-profit** si $P \ge T$. Un seul déclenchement : les stops passent avant l'objectif, si un écart brutal franchit plusieurs seuils à la fois.
  - effet : un ordre de **vente au marché** de toute la quantité détenue, exécuté par le modèle d'exécution unique (F-TRD-04 à F-TRD-07) ; le prix obtenu peut donc être moins bon que le seuil (fourchette, glissement), comme sur un vrai marché.

  Le plus haut part du dernier cours à la pose sur une position ouverte, ou du prix d'exécution quand la protection a été posée avec l'ordre d'achat. Changer les seuils fait repartir le plus haut du dernier cours.
- **Hypothèses et limites :** cohérence exigée à la pose ($0 < S < P$, $T > P$) ; seuil comparé au dernier cours, pas au prix acheteur ou vendeur ; pas de protection d'une position vendeuse tant que la vente à découvert est fermée.
- **Source :** définition usuelle des ordres stop-loss, take-profit et *trailing stop* des plateformes de courtage (le seuil suit le plus haut à distance fixe en pourcentage, ne redescend jamais).
- **Exemple calculé à la main :** stop suiveur à 5 % posé à 100 : $S_{\text{suiveur}} = 100 \times 0{,}95 = $ **95** ; le cours monte à 110 : $H = 110$, $S_{\text{suiveur}} = 110 \times 0{,}95 = $ **104,50** ; le cours recule à 105 : rien ($105 > 104{,}50$, et $H$ reste 110) ; à 104,50 : **vente**. Stop-loss 90, take-profit 120 et stop suiveur 10 % posés à 100 : un cours qui tombe à 89 déclenche le **stop-loss**, jamais l'objectif.
- **Implémentation :** `core-api trading/domain/Protection.java#observe`, `#trailingStopPrice` ; contrôles `ProtectionLevels.java#check` ; déclenchement `trading/application/PendingOrders.java`, `ProtectionTrigger.java`
- **Test :** `ProtectionTest` (stop-loss, take-profit, stop suiveur 100 → 110 → 104,50, priorité des stops, attente de la position, seuils incohérents) ; `ProtectionsIntegrationTest` (vente de toute la position, stop suiveur, take-profit posé avec l'achat, annulations) ; parcours réel `protections.spec.ts`

### F-TRD-13 — Ordres d'un rééquilibrage

- **Exigences :** IA-PRD-02 (ADR-028 D12).
- **Écart d'une ligne :** $e_i = p_i \times I - V_i$, où $p_i$ est la part visée, $I$ le capital investi et $V_i$ la valeur du moment, en devise du portefeuille.
- **Quantité :** $q_i = \lfloor |e_i| / (u_i \times L_i) \rfloor \times L_i$, où $u_i = V_i / Q_i$ est la valeur d'une unité et $L_i$ la quotité. Une vente ne dépasse pas la quantité détenue. Sous une quotité, aucun ordre.
- **Ordre de passage :** les ventes d'abord, pour libérer de quoi acheter. Chaque ordre suit le circuit normal : un refus n'arrête pas les autres.
- **Unité :** quantités de l'instrument, `BigDecimal`, arrondi vers le bas.
- **Exemple calculé à la main :** 10 000 investis. A vaut 70 l'unité, de 7 000 à 5 000 : 2 000 / 70 = 28,57, soit **vendre 28**. B vaut 100 l'unité, de 3 000 à 5 000 : **acheter 20**.
- **Implémentation :** `core-api/.../trading/domain/RebalancePlanner.java`, `core-api/.../trading/application/RebalanceService.java`
- **Tests :** `RebalancePlannerTest`, `RebalanceApiIntegrationTest`
- **Affichage :** portefeuille › Recommandations › Appliquer cette proposition.

## Risque (F-RSK)

Indicateurs d'un portefeuille tel qu'il est aujourd'hui, calculés par market-engine sur l'historique des cours (ADR-012 D13). Conventions communes : rendements simples journaliers (`simpleReturn`), 252 séances par an (`TRADING_DAYS_PER_YEAR`), fenêtre des 252 derniers rendements, au moins 60 rendements (`MIN_RISK_OBSERVATIONS`, sinon « historique trop court », rien n'est inventé), VaR et ES positives = pertes, niveau de confiance 95 %, horizon 1 jour. Nombres à virgule flottante (CLAUDE.md §9) ; les montants sont arrondis aux décimales de la devise par core-api (F-TRD-03).

### F-TRD-14 — Carnet d'ordres implicite du modèle d'exécution

- **Exigences :** EXT-75 (carnet d'ordres simulé, cohérent avec le modèle d'exécution).
- **Définition :** le modèle achète une quantité $q$ à $\text{ask} \times (1 + i(q))$ avec $i(q) = k\,\sigma_j \sqrt{q / V}$ (F-TRD-05). La quantité qu'on peut acheter jusqu'au prix $p$ est l'inverse de cette loi :

  $$ Q(p) = V \left( \frac{p / \text{ask} - 1}{k\,\sigma_j} \right)^2 $$

  (côté vendeur, $1 - p / \text{bid}$). Les niveaux tombent sur une grille régulière : le premier prix au pas de cotation à partir de la fourchette, puis une demi-fourchette arrondie au pas (au moins un pas) à chaque niveau. Chaque niveau montre $Q$ en lots entiers (arrondi vers le bas) et ce qui s'ajoute depuis le niveau précédent ; un niveau au-delà de 5 % d'impact n'est pas montré.
- **Hypothèses et limites :** un carnet simulé, étiqueté « Simulé » : les vrais carnets sont payants. Il ne bouge qu'avec le dernier prix ; il ne montre pas les ordres des autres utilisateurs. Un ordre ne s'exécute qu'à la part du volume quotidien permise par passage (F-TRD-07). Sans impact ($k = 0$), le modèle n'a pas de profondeur à montrer : seule la fourchette s'affiche.
- **Source :** loi en racine carrée de F-TRD-05 (Almgren et al., 2005), inversée.
- **Exemple calculé à la main :** prix 100, fourchette de 5 pb : bid 99,975, ask 100,025 ; pas 0,01, une demi-fourchette vaut 2,5 pas, arrondie à 2 : niveaux 100,03 ; 100,05 ; 100,07 ; 100,09. $\sigma = 0{,}252$ : $\sigma_j = 0{,}015\,874\,5$ ; $k = 0{,}5$, $V = 1\,000\,000$. À 100,05 : $100{,}05 / 100{,}025 - 1 = 0{,}000\,249\,94$ ; $Q = 1\,000\,000 \times (0{,}000\,249\,94 / 0{,}007\,937\,25)^2 = $ **991** actions jusqu'à ce prix, dont 952 à ce niveau (39 à 100,03).
- **Implémentation :** `libs/execution-model/src/floorlight_execution_model/order_book.py::implied_book`, `quantity_up_to` ; `market-engine services/order_book_service.py`
- **Test :** `test_order_book.py` (exemple à la main ; propriété : le total d'un niveau ne glisse pas au-delà de son prix, un lot de plus le dépasserait) ; `test_order_book_integration.py`


### F-TRD-15 — Résultat d'un ordre : réalisé ou latent

- **Exigences :** EXT-76 (analyse d'un ordre : résultat, entrée et sortie).
- **Définition :** les exécutions de l'instrument dans le portefeuille, depuis sa dernière réinitialisation, sont rejouées dans l'ordre au prix moyen pondéré $\bar P$ (F-TRD-08 ; une position revenue à zéro repart de zéro). Pour l'ordre étudié, de quantité exécutée $q$ et de frais $f$ :

  $$ \text{vente : } R = \sum_i (p_i - \bar P_i)\, q_i \qquad \text{achat : } R = (P_{\text{dernier}} - \bar p_{\text{achat}})\, q $$

  avec $\bar P_i$ le prix moyen de la position au moment de chaque vente. Le résultat net vaut $R - f$ ; le rapport $R$ / coût d'entrée de la quantité. En devise de cotation.
- **Hypothèses et limites :** sans l'effet de change (le résultat du portefeuille, F-TRD-09, le compte) ; un achat se mesure au dernier prix connu, latent même si la position a été vendue depuis.
- **Exemple calculé à la main :** 10 achetés à 100, 10 à 120 : $\bar P = 110$ ; vente de 5 à 130, frais 0,65 : $R = (130 - 110) \times 5 = $ **100**, net **99,35**, $100 / 550 = $ **18,18 %**. Achat de 10 à 100, frais 1, dernier prix 104 : latent **40**, net **39**.
- **Implémentation :** `core-api trading/domain/OrderResult.java#of` ; `trading/application/OrderAnalysisService.java`
- **Test :** `OrderResultTest` ; `OrderApiIntegrationTest#anOrderIsExplainedWithItsReasonItsResultAndItsPosition`
### F-RSK-01 — Simulation historique du portefeuille d'aujourd'hui, rendements, volatilité annualisée

- **Exigences :** RSK-02 (volatilité), UI-08 (rendement, volatilité).
- **Définition :** chaque position $k$ garde sa quantité d'aujourd'hui ; son cours de chaque séance $t$ est converti au taux de la même séance (F-TRD-01 : paire directe, inverse ou croisée par le dollar), puis ramené à sa valeur d'aujourd'hui $v_k$ :

  $$ v_{k,t} = \frac{P_{k,t}\,X_{k,t}}{P_{k,T}\,X_{k,T}}\, v_k \qquad V_t = L + \sum_k v_{k,t} $$

  avec $L$ les liquidités. Seules les séances où tous les instruments détenus, les taux utiles et l'indice de référence ont coté sont gardées. Puis

  $$ r_t = \frac{V_t}{V_{t-1}} - 1 \qquad R_{\text{période}} = \frac{V_T}{V_0} - 1 \qquad \sigma_{\text{an}} = s(r)\,\sqrt{252} $$

  avec $s$ l'écart-type sans biais ($n - 1$).
- **Hypothèses et limites :** décrit le risque de la composition actuelle, pas la performance passée réelle du portefeuille (courbe de valeur : tranche C7) ; les liquidités ne rapportent pas d'intérêts ; une séance fériée sur une place est écartée pour toutes.
- **Source :** méthode de la simulation historique (Jorion, *Value at Risk*, 3ᵉ éd., chap. 10) ; annualisation en racine du temps.
- **Exemple calculé à la main :** valeurs 100 → 110 → 99 → 108,9 : rendements +10 %, −10 %, +10 % ; moyenne 0,033333 ; écarts² 0,004444 + 0,017778 + 0,004444 = 0,026667, divisés par 2 → $s = 0{,}115470$ ; $\sigma_{\text{an}} = 0{,}115470 \times 15{,}874508 = $ **1,833030** ; rendement de la période **+8,9 %**. Conversion : Toyota reste à 3 000 JPY, 1 USD = 150 puis 165 JPY : en dollars, −9,090909 % puis +10 % ; écarts ±0,0954545 sur 252 rendements → $\sigma_{\text{an}} = \sqrt{252 \times 0{,}0954545^2 / 251} \times \sqrt{252} = $ **1,518309** (0 en yens).
- **Implémentation :** `market-engine app/domain/portfolio_history.py` ; `app/domain/risk_metrics.py::simple_returns`, `period_return`, `annualized_volatility` ; `app/services/risk_service.py`
- **Test :** `test_portfolio_history.py`, `test_risk_metrics.py::TestReturnsAndVolatility`, `test_risk_integration.py::test_a_yen_stock_moves_in_dollars_with_the_exchange_rate`

### F-RSK-02 — VaR et Expected Shortfall historiques

- **Exigences :** RSK-02 (VaR historique, CVaR / Expected Shortfall), UI-08 (VaR).
- **Définition :** les $n$ rendements rangés du pire au meilleur $r_{(1)} \le \dots \le r_{(n)}$, la queue compte $k = \lceil n\,(1 - \alpha) \rceil$ séances (au moins 1, $\alpha$ = 95 %) :

  $$ \text{VaR}_\alpha = -\,r_{(k)} \qquad \text{ES}_\alpha = -\frac{1}{k}\sum_{i=1}^{k} r_{(i)} \qquad \text{montant} = \text{part} \times V_T $$

- **Hypothèses et limites :** l'avenir ressemble à l'année écoulée ; $n \times 5\,\%$ est arrondi à $10^{-9}$ avant l'entier supérieur (100 × 0,05 s'écrit 5,000000000000004 en flottant).
- **Source :** définitions usuelles (Jorion, chap. 5 ; Acerbi et Tasche, 2002, pour l'Expected Shortfall).
- **Exemple calculé à la main :** 40 rendements : −5 %, −3 %, −2 % et 37 fois +1 % ; $k = \lceil 40 \times 0{,}05 \rceil = 2$ ; VaR = **3 %**, ES = (5 % + 3 %) / 2 = **4 %**. Portefeuille qui alterne 10 000 et 10 600 USD : 126 séances à +6 %, 126 à −5,660377 % ; $k = \lceil 12{,}6 \rceil = 13$ séances, toutes à −5,660377 % : VaR = ES = **566,04 USD**.
- **Implémentation :** `market-engine app/domain/value_at_risk.py::tail_size`, `historical_loss`
- **Test :** `test_value_at_risk.py::TestTail`, `TestHistorical` (dont la propriété ES ≥ VaR, `hypothesis`) ; `test_risk_integration.py::test_the_three_var_methods_with_95_percent_and_one_day`

### F-RSK-03 — VaR et Expected Shortfall paramétriques (loi normale)

- **Exigences :** RSK-02 (VaR paramétrique, ES).
- **Définition :** rendements supposés normaux, de moyenne $m$ et d'écart-type $s$ ; $z = \Phi^{-1}(\alpha)$ (1,644854 à 95 %), $\varphi$ la densité normale :

  $$ \text{VaR}_\alpha = z\,s - m \qquad \text{ES}_\alpha = \frac{s\,\varphi(z)}{1 - \alpha} - m $$

- **Hypothèses et limites :** queues plus minces que celles des marchés : sous-estime les krachs (c'est dit dans la bulle du glossaire).
- **Source :** méthode variance-covariance (RiskMetrics, J.P. Morgan, 1996).
- **Exemple calculé à la main :** $m = 0{,}1\,\%$, $s = 2\,\%$ : VaR = 1,644854 × 0,02 − 0,001 = **3,1897 %** ; $\varphi(z) = 0{,}103136$, ES = 0,02 × 0,103136 / 0,05 − 0,001 = **4,0254 %**.
- **Implémentation :** `market-engine app/domain/value_at_risk.py::parametric_loss`
- **Test :** `test_value_at_risk.py::TestParametric`

### F-RSK-04 — VaR et Expected Shortfall Monte Carlo

- **Exigences :** RSK-02 (VaR Monte Carlo).
- **Définition :** moyennes $\mu$ et covariance $\Sigma$ des rendements des instruments ; $L$ tel que $L L^\top = \Sigma$ (Cholesky ; valeurs propres négatives ramenées à 0 si $\Sigma$ n'est que semi-définie) ; 10 000 séances $z \sim \mathcal{N}(0, I)$, graine fixe 20 261 028 :

  $$ r = \mu + L\,z \qquad G = \sum_k v_k\, r_k $$

  VaR et ES lues sur les gains simulés $G$ comme en F-RSK-02 (en montant).
- **Hypothèses et limites :** loi normale multivariée (corrélations prises en compte, queues minces) ; graine fixe : même portefeuille, même résultat.
- **Source :** Glasserman, *Monte Carlo Methods in Financial Engineering*, chap. 9 ; décomposition de Cholesky comme pour les prix corrélés du mode Simulé (F-MKT-05).
- **Exemple / vérification :** une seule position, 10 000 USD : la VaR simulée rejoint la VaR paramétrique × 10 000 à 3 % près ; deux instruments identiques (covariance singulière) = une seule position de même valeur ; deux instruments indépendants : VaR plus faible qu'une seule position (diversification).
- **Implémentation :** `market-engine app/domain/value_at_risk.py::monte_carlo_loss`, `covariance_factor`
- **Test :** `test_value_at_risk.py::TestMonteCarlo`

### F-RSK-05 — Ratios de Sharpe et de Sortino

- **Exigences :** RSK-02, UI-08 (Sharpe).
- **Définition :** $\bar r$ moyenne des rendements journaliers, $r_f$ taux sans risque annuel (taux directeur de la devise du portefeuille ; 0 sans taux suivi, dit à l'écran) :

  $$ \text{Sharpe} = \frac{252\,\bar r - r_f}{\sigma_{\text{an}}} \qquad \text{DD} = \sqrt{\tfrac{1}{n}\sum_t \min\!\left(r_t - \tfrac{r_f}{252},\,0\right)^2}\;\sqrt{252} \qquad \text{Sortino} = \frac{252\,\bar r - r_f}{\text{DD}} $$

  Aucun ratio si la volatilité (ou l'écart à la baisse) est nulle.
- **Hypothèses et limites :** les liquidités ne rapportent rien dans le simulateur : face au taux sans risque, un portefeuille surtout en liquidités a un ratio très négatif (expliqué à l'écran).
- **Source :** Sharpe (1966, 1994) ; Sortino et Price (1994).
- **Exemple calculé à la main :** rendements +10 %, −10 %, +10 %, $r_f$ = 2,52 % (0,01 % par séance) : $252\,\bar r = 8{,}4$ ; Sharpe = 8,3748 / 1,833030 = **4,568828** ; seule −10 % passe sous 0,01 % : écart −0,1001, $\sqrt{0{,}1001^2/3} \times \sqrt{252} = 0{,}917432$ ; Sortino = 8,3748 / 0,917432 = **9,128527**.
- **Implémentation :** `market-engine app/domain/risk_metrics.py::sharpe_ratio`, `downside_deviation`, `sortino_ratio` ; taux `risk_service.py::_risk_free_rate`
- **Test :** `test_risk_metrics.py::TestRiskAdjustedReturns` ; `test_risk_integration.py::test_the_risk_free_rate_is_the_policy_rate_of_the_currency`

### F-RSK-06 — Drawdown maximal

- **Exigences :** RSK-02, UI-08 (max drawdown).
- **Définition :** $\text{MDD} = \max_t \dfrac{\max_{s \le t} V_s - V_t}{\max_{s \le t} V_s}$, positif (0,25 = baisse de 25 % depuis un sommet).
- **Source :** définition usuelle (Magdon-Ismail et Atiya, 2004).
- **Exemple calculé à la main :** 100 → 120 → 90 → 130 → 104 : 120 → 90 = 25 %, 130 → 104 = 20 % → **25 %**. Portefeuille 10 000 ↔ 10 600 : 600 / 10 600 = **5,660377 %**.
- **Implémentation :** `market-engine app/domain/risk_metrics.py::max_drawdown`
- **Test :** `test_risk_metrics.py::TestDrawdown`, `test_risk_integration.py::test_portfolio_indicators_match_the_hand_calculation`

### F-RSK-07 — Bêta face à l'indice de référence

- **Exigences :** RSK-02 (bêta).
- **Définition :** $\beta = \dfrac{\operatorname{cov}(r, r_I)}{\operatorname{var}(r_I)}$ (estimateurs $n - 1$), $r_I$ les rendements de l'indice dans sa devise : S&P 500 (USD), Euro Stoxx 50 (EUR), TUNINDEX (TND) ; le plus proche sinon (GBP, CHF : Euro Stoxx 50 ; JPY : S&P 500), dit à l'écran (ADR-012 D3).
- **Hypothèses et limites :** clôtures non simultanées (Tokyo, Paris, New York) : le bêta d'un instrument d'une autre place est sous-estimé.
- **Source :** modèle de marché (Sharpe, 1963).
- **Exemple calculé à la main :** écarts de l'actif 0,01, −0,02, 0,02, −0,01 ; de l'indice 0,005, −0,015, 0,015, −0,005 : Σ produits 0,0007, Σ carrés 0,0005 → **β = 1,4**. Coca-Cola qui bouge exactement comme l'indice : **β = 1**. Portefeuille à deux états : β = (6 % + 5,660377 %) / (10 % + 9,090909 %) = **0,610782**.
- **Implémentation :** `market-engine app/domain/risk_metrics.py::beta` ; `risk_service.py::_benchmark`
- **Test :** `test_risk_metrics.py::TestBeta`, `test_risk_integration.py`

### F-RSK-08 — Exposition et concentration (indice de Herfindahl-Hirschman)

- **Exigences :** RSK-02 (exposition, concentration HHI), UI-08 (exposition).
- **Définition :** $\text{exposition brute} = \sum_k |v_k| / V$, nette $= \sum_k v_k / V$ ; avec $w_k = |v_k| / \sum_j |v_j|$ :

  $$ \text{HHI} = \sum_k w_k^2 \in \left[\tfrac{1}{n},\,1\right] \qquad n_{\text{effectif}} = 1/\text{HHI} $$

- **Source :** indice de Herfindahl-Hirschman (mesure de concentration usuelle).
- **Exemple calculé à la main :** parts 50 %, 30 %, 20 % : 0,25 + 0,09 + 0,04 = **0,38**, soit ≈ **2,6** positions de même taille. 6 000 et 4 000 USD sans liquidités : exposition **100 %**, HHI 0,36 + 0,16 = **0,52**.
- **Implémentation :** `market-engine app/domain/risk_metrics.py::herfindahl_index` ; `risk_service.py::_exposure`
- **Test :** `test_risk_metrics.py::TestConcentration` (propriété $1/n \le$ HHI $\le 1$, `hypothesis`) ; `test_risk_integration.py::test_positions_exposure_and_correlations`

### F-RSK-09 — Matrice de corrélation des rendements

- **Exigences :** RSK-02 (matrice de corrélation).
- **Définition :** corrélation de Pearson des rendements journaliers (dans la devise du portefeuille) de chaque paire d'instruments ; aucune pour une série sans variation (jamais un chiffre inventé). À l'écran : carte de chaleur divergente, chiffre écrit dans chaque case ; une paire est dite « presque sans lien » sous 0,3 en valeur absolue.
- **Source :** coefficient de Pearson.
- **Exemple calculé à la main :** deux séries de rendements 1 %, 2 %, −1 % et −2 %, −4 %, 2 % : **−1** ; série constante : **aucune corrélation**.
- **Implémentation :** `market-engine app/domain/risk_metrics.py::correlation_matrix` ; interface `features/portfolios/utils/risk.ts::correlationMatrix`, `summarizeCorrelations`
- **Test :** `test_risk_metrics.py::TestCorrelation`, `risk.test.ts`, `RiskCard.test.tsx`

### F-RSK-10 — Duration de Macaulay, duration modifiée, DV01 et choc de taux

- **Exigences :** RSK-02 (duration et sensibilité aux taux des obligations).
- **Définition :** au rendement actuariel $y$ (F-ANA-11), flux restants $F_i$ à $t_i$ années (ACT/365) :

  $$ D = \frac{\sum_i t_i\,F_i\,(1+y)^{-t_i}}{\sum_i F_i\,(1+y)^{-t_i}} \qquad D_{\text{mod}} = \frac{D}{1+y} \qquad \text{DV01} = D_{\text{mod}} \times v \times 0{,}0001 \qquad \text{choc}_{+1\,\text{pt}} = D_{\text{mod}} \times v \times 0{,}01 $$

  Portefeuille : $D_{\text{mod}}$ moyenne pondérée par la valeur des obligations, DV01 et choc additionnés.
- **Hypothèses et limites :** approximation du premier ordre (sans convexité) ; rendement lu sur le dernier cours pied de coupon.
- **Source :** Macaulay (1938) ; Fabozzi, *Bond Markets, Analysis and Strategies*, chap. 4.
- **Exemple calculé à la main :** 2 ans, coupon annuel 5 %, acheté au pair un jour de coupon ($y$ = 5 %) : 5 / 1,05 = 4,761905 à 1 an, 105 / 1,05² = 95,238095 à 2 ans ; $D = (4{,}761905 + 2 \times 95{,}238095) / 100 = $ **1,952381** an ; $D_{\text{mod}} = $ **1,859410** : +1 point de base → prix ≈ −0,0186 % (vérifié par le prix exact à 1e-3 près). Zéro-coupon : $D$ = son échéance.
- **Implémentation :** `market-engine app/domain/bond_pricing.py::macaulay_duration`, `modified_duration` ; `risk_service.py::_bond_risk`
- **Test :** `test_bond_pricing.py::TestDuration`, `test_risk_integration.py::test_a_bond_shows_its_duration_and_rate_sensitivity`

### F-RSK-11 — Feu de risque d'un ordre : parts avant et après, limites à deux seuils, score

- **Exigences :** RSK-01 (score 0-100, avant → après, 3 raisons, blocage), RSK-03 (limites configurables par actif, classe, devise).
- **Définition :** composition $V = L + \sum_k v_k$ (liquidités et valeurs du moment, devise du portefeuille). Un ordre envisagé vaut $m = q \times P \times X$ (quantité, prix de l'ordre ou dernier cours, taux du moment, arrondi aux décimales de la devise) :
  - achat : $v_s \leftarrow v_s + m$, $L \leftarrow L - m$ ;
  - vente de $q$ sur $Q$ détenus : $v_s \leftarrow v_s\,(Q - q)/Q$, $L \leftarrow L + v_s\,q/Q$ (en proportion, sans les frais).

  Chaque limite a un **seuil d'avertissement** $a$, un **seuil de blocage** $b$, ou les deux, avec $a < b$ (ADR-012 D21, décision du 29/10/2026). Pour chaque limite concernée (l'instrument, sa classe, sa devise d'exposition si elle est étrangère, la VaR historique F-RSK-02) : part avant $w_0$, après $w_1$ (6 décimales), et score de la limite, une ligne brisée qui vaut 60 au seuil d'avertissement et 100 au seuil de blocage :

  $$ s(w) = \begin{cases} 60\,w/a & \text{si } w \le a \\ \min\left(100,\ 60 + 40\,\dfrac{w - a}{b - a}\right) & \text{si } w > a \end{cases} \quad (\text{deux seuils}) $$

  $$ s(w) = \min(100,\ 100\,w/b) \ (\text{blocage seul}) \qquad s(w) = \min(99,\ 60\,w/a) \ (\text{avertissement seul}) $$

  Chaque score est arrondi à l'unité au plus proche pair ; $\text{score} = \max_k s_k(w_1)$, plafonné à 100 ; 100 si les liquidités ne suffisent pas à un achat. Feu **vert** sous 60, **orange** de 60 à 99 (dès un seuil d'avertissement), **rouge** à 100 (seuil de blocage) ou si l'ordre est bloqué. Un avertissement seul ne rend jamais le feu rouge. Un seuil est **franchi** quand la part va strictement au-delà. **Bloqué** si le seuil de blocage est franchi après l'ordre ($w_1 > b$) **et** la part aggravée ($w_1 > w_0$), ou si les liquidités manquent. Trois raisons : d'abord ce qui bloque, puis les limites au plus fort score ; chacune nomme les seuils en langage simple.
- **Limites de la plateforme** (ADR-012 D14, D21), tant que le portefeuille n'a pas sa règle générale pour un type : par instrument, **avertissement au-delà de 40 %** et **blocage au-delà de 60 %** ; 80 % par classe d'actifs, 60 % par devise étrangère, VaR 95 % à 1 jour de 3 % de la valeur (avertissements). Les seuils d'une cible (un instrument, une classe, une devise) remplacent les deux seuils généraux.
- **Hypothèses et limites :** sans les frais ni le glissement (l'estimation du coût est à côté) ; la vente ne bloque jamais quand elle réduit une part déjà trop lourde. Les seuils 60 et 100 du score sont ceux du feu : ils ne dépendent d'aucun paramètre caché.
- **Exemple calculé à la main :** 10 000 USD : 6 000 de liquidités, Coca-Cola 3 000, Airbus 1 000 (en euros) ; limites de la plateforme.
  - Achat de 1 500 USD de Coca-Cola : 30 % → 45 %, $60 + 40 \times (0{,}45 - 0{,}40)/0{,}20 = $ **70**, **orange**, l'ordre passe ; raison « Avertissement : KO : 30,0 % → 45,0 % du portefeuille, au-delà du seuil d'avertissement de 40 % : l'ordre passe, il serait bloqué au-delà de 60 %. » ; actions 40 % → 55 % : $60 \times 0{,}55/0{,}80 = 41{,}25$.
  - Achat de 3 500 USD : 30 % → 65 % → **bloqué**, score **100**, rouge : « Bloqué : KO : 30,0 % → 65,0 % du portefeuille, au-delà du seuil de blocage de 60 %. »
  - Achat de 500 USD : 35 % : $60 \times 0{,}35/0{,}40 = 52{,}5$ → **52** (au plus proche pair), **vert**.
  - Achat de 200 USD d'Airbus : Airbus 12 % ($60 \times 0{,}12/0{,}40 = 18$), actions 42 % ($31{,}5$), euro 12 % pour 60 % ($12$) : **32**, **vert**.
  - VaR de 1 % → 3,5 % pour un avertissement à 3 % : $60 \times 0{,}035/0{,}03 = $ **70**, orange, sans blocage ; à 6 % : 120 plafonné à **99**.
  - Coca-Cola à 70 %, vente de 500 USD : 65 %, encore au-delà du blocage mais allégée : **non bloquée**, feu rouge.
  - Achat de 7 000 USD avec 6 000 de liquidités : **bloqué**, « il manque » 1 000 USD.
- **Implémentation :** `core-api risk/domain/Composition.java#after`, `PreTradeEvaluation.java#evaluate`, `LimitLevels.java` (score et seuils franchis), `LimitUsage.java`, `LimitReasons.java`, `DefaultRiskLimits.java`, `LimitRuleChecks.java` (un seuil de chaque nature, avertissement plus bas) ; revérification au passage de l'ordre `trading/application/OrderService.java#requireWithinRiskLimits`
- **Test :** `LimitLevelsTest` (score de chaque forme, franchissement strict), `PreTradeEvaluationTest` (12 cas, exemples ci-dessus), `LimitRuleChecksTest`, `RiskLimitsApiIntegrationTest` (vert, orange puis rouge, ordre entre les deux seuils passé, ordre refusé puis accepté après avoir relevé le seuil de blocage, seuils inversés refusés)

### F-RSK-12 — Score de diversification : positions, classes d'actifs, corrélations

- **Exigences :** RSK-03 (score de diversification avec alertes et suggestions).
- **Définition :** avec $n_{\text{eff}} = 1/\text{HHI}$ (F-RSK-08, positions seules), $k$ le nombre de classes d'actifs détenues (1 à 4) et $\bar\rho$ la moyenne simple des corrélations des paires de positions (F-RSK-09) :

  $$ D = \underbrace{50 \times \frac{\min(n_{\text{eff}},\,10)}{10}}_{\text{positions}} + \underbrace{25 \times \frac{k - 1}{3}}_{\text{classes}} + \underbrace{25 \times \left(1 - \max(\bar\rho,\,0)\right)}_{\text{corrélations}} $$

  arrondi au plus proche pair ; la part des corrélations vaut 0 avec une seule position ou sans corrélation connue (historique trop court, séries sans variation). Niveau **faible** sous 40 (alerte), **moyen** de 40 à 69, **bon** à partir de 70.
- **Alertes et suggestions** (trois au plus, dans cet ordre) : diversification faible ; une position au-delà de 25 % de la valeur investie ; une seule classe d'actifs ; corrélation moyenne au-delà de 0,6 ; moins de 3 positions de même taille équivalentes.
- **Hypothèses et limites :** une corrélation négative ne rapporte pas plus que nulle ; moyenne simple, non pondérée par la valeur ; les liquidités ne comptent pas (elles sont mesurées par l'exposition, F-RSK-08).
- **Source :** nombre effectif de positions (inverse de l'indice de Herfindahl-Hirschman) ; principe de diversification de Markowitz (1952) : le risque baisse avec le nombre de positions et leur faible corrélation.
- **Exemple calculé à la main :** parts 50 %, 30 %, 20 % (HHI 0,38, $n_{\text{eff}} = 2{,}6316$) : 50 × 0,26316 = **13,158** ; actions et obligations : 25 × 1/3 = **8,333** ; corrélations 0,5, 0,1, −0,2, moyenne 0,1333 : 25 × 0,8667 = **21,667** ; total 43,158 → **43, moyen**. Une seule position : 50 × 1/10 = **5, faible**. Dix positions égales dans les quatre classes, corrélation moyenne négative : **100, bon**. Coca-Cola 6 000 et Airbus 4 000 USD, corrélation inconnue : 1/0,52 = 1,923 → 9,615 ; une classe : 0 ; **10, faible**.
- **Implémentation :** `market-engine app/domain/diversification.py` ; `app/services/risk_service.py` ; conseils `core-api risk/domain/DiversificationAdvice.java`
- **Test :** `test_diversification.py` (4 exemples ci-dessus), `test_risk_integration.py::test_positions_exposure_and_correlations` ; `DiversificationAdviceTest` (3) ; `RiskApiIntegrationTest` ; interface `RiskCard.test.tsx`

### F-RSK-13 — VaR paramétrique d'une position et feu de risque de la démonstration publique

- **Exigences :** RSK-01 (feu de risque, score 0-100), RSK-02 (VaR paramétrique) ; chapitre 03 « Le risque » de la page d'accueil (ADR-015).
- **Définition :** un portefeuille de démonstration de capital $K = 100\,000$ USD, sans aucune position, achète $q$ actions au prix $P$, de volatilité annuelle $\sigma$. Valeur de la position $v = q \times P$, part $w = v / K$ ; volatilité d'une journée $\sigma_j = \sigma / \sqrt{252}$ ; rendement moyen supposé nul sur un jour :

  $$ \text{VaR}_{95\,\%,\ 1\,\text{j}} = 1{,}644854 \times \sigma_j \times v \qquad \text{part de VaR} = \text{VaR} / K $$

  Le feu et le score sont ceux de F-RSK-11, avec les limites de la plateforme (instrument 40 % / 60 %, classe d'actifs 80 %, VaR 3 % de la valeur) et la VaR ci-dessus à la place de la VaR historique. Une position plus grande que le capital est refusée (`POSITION_EXCEEDS_CAPITAL`).
- **Hypothèses et limites :** loi normale (comme F-RSK-03), une seule position, sans frais : c'est une démonstration pédagogique, pas le contrôle d'un vrai portefeuille.
- **Source :** méthode variance-covariance (RiskMetrics, J.P. Morgan, 1996) ; racine du temps pour passer de l'année au jour.
- **Exemple calculé à la main :** 200 actions à 100 USD, $\sigma = 20\,\%$ : $v = 20\,000$, $\sigma_j = 0{,}20/15{,}874508 = 0{,}0125988$, VaR $= 1{,}644854 \times 0{,}0125988 \times 20\,000 = $ **414,46 USD** (0,4145 % du capital) ; part 20 % : $60 \times 0{,}20/0{,}40 = $ **30**, **vert**. 500 actions : 50 %, $60 + 40 \times 0{,}10/0{,}20 = $ **80**, **orange**, VaR **1 036,16**. 700 actions : 70 %, au-delà du blocage de 60 % : **rouge**. 200 actions avec $\sigma = 80\,\%$ : VaR **1 657,86**.
- **Implémentation :** `core-api risk/domain/RiskPreview.java`, `risk/application/RiskPreviewService.java` ; route publique `POST /api/v1/public/risk-preview`
- **Test :** `RiskPreviewTest` (4 exemples ci-dessus) ; `RiskPreviewApiIntegrationTest` (orange à 500, refus au-delà du capital, volatilité hors bornes)

### F-RSK-14 — Répartition par instrument, classe, secteur, zone et devise

- **Exigence :** EXT-143.
- **Définition :** pour chaque dimension, la part de chaque clé dans la valeur totale, liquidités comprises : $w_k = \sum_{i \in k} v_i / (C + \sum_i v_i)$. Les liquidités sont une ligne à part (« Liquidités »), sauf pour la devise, où elles comptent dans la devise du portefeuille. Une paire de devises expose à sa devise de base. Un instrument sans secteur (obligation, matière première, devise) va dans « Hors actions » ; la zone vient du pays de la place (registre des places), « Mondial » pour une devise ou une matière première.
- **Exemple calculé à la main :** 600 d'Apple, 300 d'un Bund, 100 de liquidités en euros : instrument 60 / 30 / 10 % ; secteur Technologies 60 %, Hors actions 30 %, Liquidités 10 % ; devise USD 60 %, EUR 40 %.
- **Implémentation :** `market-engine app/domain/allocation.py`, `geographic_zones.py`
- **Test :** `test_each_dimension_adds_up_to_the_whole_portfolio_by_hand`, `test_zones_follow_the_class_then_the_country_of_the_place`

### F-RSK-15 — Ratio de diversification

- **Exigence :** EXT-143.
- **Définition :** $DR = \dfrac{\sum_i w_i \sigma_i}{\sigma_p}$, $w_i$ la part de la position dans la valeur investie, $\sigma_i$ l'écart-type de ses rendements journaliers, $\sigma_p$ celui du portefeuille investi ($r_p = \sum_i w_i r_i$). $DR = 1$ : aucune diversification ; plus il monte, plus les positions se compensent. Aucun avec une seule position.
- **Source :** Y. Choueifaty et Y. Coignard, « Toward Maximum Diversification », *Journal of Portfolio Management*, 2008.
- **Exemple calculé à la main :** deux actifs non corrélés à parts égales, rendements (1, −1, 1, −1) % et (1, 1, −1, −1) % : $\sigma_1 = \sigma_2 = 0{,}011547$ ; portefeuille (1, 0, 0, −1) % : $\sigma_p = 0{,}008165$ ; $DR = $ **√2 = 1,414**. Deux actifs identiques : **1**.
- **Implémentation :** `market-engine app/domain/allocation.py` (`diversification_ratio`)
- **Test :** `test_two_uncorrelated_assets_in_equal_parts_give_root_two_by_hand`, `test_identical_assets_do_not_diversify`

### F-RSK-16 — Corrélations principales et règles de diversification avant l'ordre

- **Exigence :** EXT-143, EXT-144.
- **Corrélations principales :** les trois paires de positions de plus forte corrélation (F-RSK-09), de la plus forte à la moins forte.
- **Règles avant l'ordre :** la part du secteur et de la zone de l'instrument, avant et après l'ordre (F-RSK-14 sur les deux compositions), face aux seuils (F-RSK-11) : par défaut un avertissement au-delà de 40 % pour un secteur et de 70 % pour une zone ; une politique adoptée peut ajouter un seuil de blocage. L'instrument (40 % / 60 %), la classe (80 %) et la devise (60 %) gardent leurs règles.
- **Exemple calculé à la main :** secteur 30 % → 50 % : au-delà de 40 %, « Avertissement : Secteur Technologies de l'information : 30,0 % → 50,0 % du portefeuille, au-delà du seuil d'avertissement de 40 % : l'ordre passe. » Avec un blocage à 45 % : « Bloqué … au-delà du seuil de blocage de 45 %. »
- **Implémentation :** `market-engine allocation.py` (`top_correlations`) ; `core-api risk/application/PreTradeCheckService.java` (`concentrations`), `risk/domain/PreTradeEvaluation.java`
- **Test :** `test_the_most_correlated_pairs_first`, `DiversificationRulesTest`

## Performance du portefeuille (F-PRF)

### F-PRF-01 — Valeur du portefeuille chaque jour ouvré

- **Exigences :** UI-05 (courbe de valeur).
- **Définition :** le journal du portefeuille est rejoué depuis la dernière réinitialisation (ou l'ouverture) en états de fin de journée UTC : liquidités $C_d$ et quantités $q_{i,d}$. Pour chaque jour ouvré $d$ (le premier jour toujours compris) :

  $$ V_d = C_d + \sum_i q_{i,d} \times P_{i,d} \times X_{i,d} $$

  avec $P_{i,d}$ la dernière clôture connue de l'instrument à cette date et $X_{i,d}$ le dernier taux connu de sa devise vers celle du portefeuille (1 si c'est la même ; croisé par le dollar sinon, comme F-TRD-01).
- **Hypothèses et limites :** un jour où un instrument détenu n'a encore aucune clôture connue est écarté (sa valeur serait inventée) ; le jour même, la clôture est le dernier cours de la journée ; les clôtures chargées couvrent environ 400 séances.
- **Source :** valorisation au prix de marché (*mark-to-market*).
- **Exemple calculé à la main :** 19/10, 10 000 USD ; 20/10, 8 760 + 20 KO × 62 = **10 000** ; 21/10, KO garde sa clôture du 20 : **10 000** ; 22/10, 7 110 + 20 × 63 + 10 AIR × 150 EUR × 1,20 = **10 170** ; 23/10, 7 110 + 1 260 + 10 × 160 × 1,20 = **10 290**.
- **Implémentation :** `core-api portfolio/domain/JournalReplay.java` ; `market-engine app/domain/portfolio_performance.py` (`value_curve`).
- **Test :** `JournalReplayTest` (2) ; `test_portfolio_performance.py` ; `test_risk_integration.py::TestPerformance` ; `PerformanceApiIntegrationTest`.

### F-PRF-02 — Rendement sur une période

- **Exigences :** UI-05 (rendement 1J, 1S, 1M, 3M, 1A, depuis le début) ; EXT-89 (YTD et 5A, ajoutés le 12/11/2026).
- **Définition :** rendement simple $R = V_{\text{fin}} / V_{\text{début}} - 1$, où $V_{\text{fin}}$ est la dernière valeur et $V_{\text{début}}$ la dernière valeur connue au premier jour de la période : la veille (1 jour), 7 jours avant (1 semaine), le même jour 1, 3, 12 ou 60 mois plus tôt (le dernier jour du mois s'il n'existe pas : 31/03 → 28/02) ; depuis le début de l'année (YTD), le 31 décembre de l'année précédente. Pour une période plus longue que le portefeuille (et « depuis le début »), $V_{\text{début}}$ est sa **valeur à l'ouverture** : le capital initial, avant tout ordre (aussi après une réinitialisation). Le premier point de la courbe est déjà une fin de journée : pris comme départ, il effaçait les frais et l'écart des ordres du premier jour (erreur trouvée et corrigée le 29/10/2026). Un indice n'a pas de valeur d'ouverture : il part de son premier point.
- **Hypothèses et limites :** aucun apport ni retrait d'argent après l'ouverture (seule la réinitialisation remet le capital, et l'historique repart d'elle) : le rendement simple suffit, sans pondération par les flux. Un portefeuille plus jeune que la période part de son premier jour, et l'écran le dit.
- **Exemple calculé à la main (départs, EXT-89) :** fin le 13/11/2026 → YTD part du 31/12/2025 ; 5 ans, du 13/11/2021 ; fin le 29/02/2028 → 5 ans part du 28/02/2023.
- **Exemple calculé à la main :** ouvert le 19/10 avec 10 000, 10 000 le 19/10, 10 170 le 22, 10 290 le 23 : 1 jour, 10 290 / 10 170 − 1 = **+1,1799 %** ; depuis le début, 10 290 / 10 000 − 1 = **+2,9 %** ; 1 mois : portefeuille plus jeune, **+2,9 %** depuis le 19/10. Premier jour : ouvert avec 10 000, 9 997,45 en fin de journée (frais et écart d'un achat) : depuis l'ouverture, 9 997,45 / 10 000 − 1 = **−0,0255 %**, et non 0.
- **Variation en valeur** (ajoutée le 29/10/2026 pour le « P&L du jour » du tableau de bord, UI-02) : $\Delta V = V_{\text{fin}} - V_{\text{début}}$, dans la devise du portefeuille, chacune arrondie d'abord aux décimales de la devise (au plus proche pair) comme les points de la courbe : l'écran montre une différence qui tombe juste avec les valeurs qu'il affiche. Sur 1 jour, c'est la variation depuis la clôture de la veille : un achat du jour ne la fait pas bouger (les liquidités baissent d'autant), ses frais et l'écart au cours, si. Exemple : 10 000,00 puis 10 290,125 → 10 290,12 − 10 000,00 = **290,12**.
- **Implémentation :** `market-engine app/domain/portfolio_performance.py` (`period_return`, `period_start_day`) ; variation en valeur : `core-api PerformanceContracts` (`valueChange`).
- **Test :** `test_portfolio_performance.py` (dont `test_a_period_older_than_the_portfolio_starts_from_its_value_at_opening`) ; `test_risk_integration.py::TestPerformance` ; `performance-curve.test.ts` ; `PerformanceApiIntegrationTest` (`valueChange`, valeur d'ouverture envoyée).

### F-PRF-03 — Indice de référence ramené au même départ

- **Exigences :** UI-05 (comparaison à un indice de référence).
- **Définition :** $B'_d = V_{d_0} \times I_d / I_{d_0}$, avec $I$ la dernière clôture connue de l'indice (S&P 500 pour le dollar, Euro Stoxx 50 pour l'euro, TUNINDEX pour le dinar ; le plus proche sinon, ADR-012 D3) et $d_0$ le premier jour de la courbe. Les deux courbes partent de la même valeur ; leurs rendements (F-PRF-02) se comparent en points.
- **Hypothèses et limites :** l'indice est pris dans sa devise, sans l'effet du change quand il n'est pas dans celle du portefeuille (signalé à l'écran) ; indices de prix, sans dividendes.
- **Exemple calculé à la main :** portefeuille 10 000 le 19/10 ; S&P 500 à 5 000 le 19 et 5 100 le 22 : le 23, 10 000 × 5 100 / 5 000 = **10 200**.
- **Implémentation :** `market-engine app/domain/portfolio_performance.py` (`rebased`).
- **Test :** `test_portfolio_performance.py` ; `test_risk_integration.py::TestPerformance`.

### F-PRF-04 — Poids d'une position dans son portefeuille

- **Exigences :** UI-03, EXT-228 (colonne « Poids » des positions).
- **Définition :** $w_k = v_k / V$, avec $v_k$ la valeur de la position au dernier cours, déjà convertie dans la devise du portefeuille par le serveur, et $V$ la valeur totale du portefeuille (liquidités comprises). Indéfini (« — ») sans cours, ou si $V \le 0$.
- **Hypothèses et limites :** les valeurs viennent de la même réponse du serveur ; ratio d'affichage en `number`, arrondi à 0,1 %. La somme des poids des positions plus la part des liquidités fait 100 % (aux arrondis près).
- **Exemple calculé à la main :** une position de 2 500 USD dans un portefeuille de 10 000 USD : $2\,500 / 10\,000 = $ **25 %**.
- **Implémentation :** `apps/web/src/features/portfolios/utils/position-weight.ts::positionWeightOf`
- **Test :** `position-weight.test.ts` — reproduit l'exemple.
- **Affichage :** colonne « Poids » des positions ouvertes, bulle « C'est quoi ? » `position-weight`.

## Administration (F-ADM)

### F-ADM-01 — Performance d'un client, tous portefeuilles en dollars

- **Exigences :** ADM-09.
- **Définition :** pour un client qui détient les portefeuilles $i$, de valeur $V_i$ et de capital initial $K_i$ dans leur devise de référence (F-TRD-02), avec $r_i$ le taux du moment de cette devise vers le dollar (F-TRD-01) :

  $$ V = \sum_i V_i \, r_i, \qquad K = \sum_i K_i \, r_i, \qquad G = V - K, \qquad g = \frac{G}{K} $$

  $V$, $K$ et $G$ sont arrondis au cent (`HALF_EVEN`), et $g$ (un `simpleReturn`) à 4 décimales. Le rendement d'un portefeuille seul est $g_i = (V_i - K_i) / K_i$.
- **Hypothèses et limites :**
  - valeur et capital sont convertis au **même** taux, celui du moment : le rendement compare des portefeuilles de devises différentes sans y mêler la variation des changes depuis l'ouverture ;
  - un portefeuille dont la devise n'a pas encore de taux vers le dollar est laissé de côté, et la valeur est dite « estimée » ;
  - sans portefeuille ($K = 0$), pas de rendement.
- **Source :** CFA Institute, *Global Investment Performance Standards* (GIPS), 2020 — rendement simple d'un ensemble de portefeuilles sans flux externe, pondéré par le capital.
- **Exemple calculé à la main :** portefeuille en USD, $K_1 = 10\,000$, $V_1 = 11\,000$ ; portefeuille en TND, $K_2 = 100\,000$, $V_2 = 95\,000$, à $r_2 = 0{,}32$ USD : $K = 10\,000 + 32\,000 = $ **42 000,00 USD**, $V = 11\,000 + 30\,400 = $ **41 400,00 USD**, $G = $ **−600,00 USD**, $g = -600 / 42\,000 = -0{,}0142857\ldots \to$ **−1,43 %**. Le portefeuille en dinars seul : $g_2 = -5\,000 / 100\,000 = $ **−5,00 %**.
- **Implémentation :** `core-api admin/domain/ClientPerformance.java#of`, `ClientPortfolio.java#returnRatio` ; interface `features/admin/components/ClientPerformancePanel.tsx`
- **Test :** `ClientPerformanceTest` (exemple ci-dessus, devise sans taux, client sans portefeuille) ; `ClientPerformanceApiIntegrationTest` (10 Apple achetées à 100 USD, Apple à 150 USD : **+5,00 %**)

### F-ADM-02 — Aperçu de l'effet d'un paramètre de modèle de prix

- **Exigences :** ADM-06 (paramètres réglables, ADR-022 D11 : « aperçu de l'effet »).
- **Définition :** sur la valeur saisie, avant de l'appliquer, une phrase par paramètre (F-MKT-01 à F-MKT-03, F-MKT-05) :

  | Paramètre | Aperçu | Formule |
  |---|---|---|
  | volatilité $\sigma$ | variation typique d'une séance (un écart-type) | $\sigma_j = \sigma / \sqrt{252}$ |
  | dérive $\mu$ | variation moyenne sur un an, hors hasard | $e^{\mu} - 1$ |
  | fréquence des sauts $\lambda$ | séances entre deux sauts, en moyenne | $252 / \lambda$ (aucun saut si $\lambda = 0$) |
  | saut moyen $\mu_J$ | saut moyen du prix | $\kappa = e^{\mu_J + \sigma_J^2/2} - 1$ |
  | dispersion $\sigma_J$ | deux sauts sur trois entre | $e^{\mu_J - \sigma_J} - 1$ et $e^{\mu_J + \sigma_J} - 1$ |
  | vitesse de retour $\kappa$ | demi-vie d'un écart à l'équilibre, en séances | $\ln 2 / \kappa \times 252$ |
  | volatilité d'un facteur de courbe | mouvement typique d'une séance, en points de base | $\sigma / \sqrt{252} \times 10\,000$ |

- **Hypothèses et limites :** ordres de grandeur pour décider, pas des prévisions : le hasard du modèle reste entier. $e^{\mu} - 1$ est la moyenne d'un GBM sur un an (et d'un Merton, dont le compensateur retire l'effet moyen des sauts) ; un écart-type couvre environ deux tirages sur trois d'une loi normale.
- **Source :** celles de F-MKT-01 à F-MKT-03 ; demi-vie d'un processus d'Ornstein-Uhlenbeck : Glasserman, 2003, §3.3.
- **Exemple calculé à la main :** Coca-Cola ($\mu = 6\,\%$, $\sigma = 19\,\%$, $\lambda = 0{,}5$, $\mu_J = -4\,\%$, $\sigma_J = 6\,\%$) :
  - $\sigma_j = 0{,}19 / 15{,}874\,508 = 0{,}011\,969$ → **±1,20 %** par séance ;
  - $e^{0{,}06} - 1 = $ **+6,18 %** sur un an ;
  - $252 / 0{,}5 = $ **504 séances**, environ 2 ans ;
  - $\kappa = e^{-0{,}04 + 0{,}0018} - 1 = e^{-0{,}0382} - 1 = $ **−3,75 %** ;
  - $e^{-0{,}10} - 1 = $ **−9,52 %** et $e^{0{,}02} - 1 = $ **+2,02 %** ;
  - courbe en dollars, $\kappa = 0{,}5$ : $0{,}693\,147 / 0{,}5 \times 252 = $ **349,3 séances** ; niveau, $\sigma = 0{,}8$ point : $0{,}008 / 15{,}874\,508 \times 10\,000 = $ **5,04 points de base**.
- **Implémentation :** `apps/web/src/features/admin/utils/parameter-effects.ts::parameterEffect` (et `dailyVolatility`, `changeOverOneYear`, `sessionsBetweenJumps`, `averageJump`, `typicalJumpRange`, `halfLifeInSessions`, `dailyMoveInBasisPoints`)
- **Test :** `parameter-effects.test.ts` (« F-ADM-02 »), `SimulationSettingsPage.test.tsx` (±1,20 % puis ±1,57 % quand la volatilité passe à 25 %)
- **Affichage :** ligne « Effet : … » sous chaque champ des fenêtres « Régler » des onglets « Modèles de prix » et « Courbes des taux ».

### F-ADM-03 — Coût d'un ordre égal à 1 % du volume quotidien

- **Exigences :** ADM-06, TRD-02.
- **Définition :** en points de base du montant, avec la fourchette $s$, les frais $c$ (pb), le coefficient d'impact $k$ et la volatilité par défaut $\sigma$ de la classe (F-TRD-04 à F-TRD-06) :

  $$ \text{coût} = \frac{s}{2} + c + \min\left(k \, \frac{\sigma}{\sqrt{252}} \sqrt{0{,}01},\ 5\,\%\right) \times 10\,000 $$

- **Hypothèses et limites :** un ordre type, égal à 1 % du volume quotidien ; sans l'arrondi au pas de cotation (F-TRD-05), qui dépend du prix de chaque instrument.
- **Source :** celles de F-TRD-04 à F-TRD-06.
- **Exemple calculé à la main :** actions ($s = 5$, $c = 10$, $k = 0{,}5$, $\sigma = 25\,\%$) : $0{,}25 / 15{,}874\,508 = 0{,}015\,749$ ; $\times\,0{,}1 \times 0{,}5 = 0{,}000\,787\,4$ → 7,87 pb ; $2{,}5 + 10 + 7{,}87 = $ **20,37 pb**. Devises ($s = 2$, $c = 0$, $k = 0{,}3$, $\sigma = 8\,\%$) : $1 + 0 + 1{,}51 = $ **2,51 pb**. Plafond : $k = 5$, $\sigma = 300\,\%$ donnent **500 pb** de glissement.
- **Implémentation :** `parameter-effects.ts::typicalOrderCost`
- **Test :** `parameter-effects.test.ts` (« F-ADM-03 ») ; `SimulationSettingsPage.test.tsx` (20,4 puis 20,9 points de base quand la fourchette passe à 6)
- **Affichage :** ligne « Effet : … » de la fenêtre « Régler » des coûts d'exécution.

### F-ADM-04 — Durée d'une séance de New York rejouée

- **Exigences :** ADM-06 (rejeu historique à vitesse réglable, ×1 à ×1000).
- **Définition :** une séance de New York dure 6 h 30, soit 23 400 secondes ; à $v$ secondes rejouées par seconde, elle dure $23\,400 / v$ secondes.
- **Exemple calculé à la main :** $v = 1\,000$ : **23 s** (23,4 arrondi) ; $v = 60$ : 390 s = **6 min 30 s** ; $v = 1$ : **6 h 30 min**.
- **Implémentation :** `parameter-effects.ts::replayedSessionSeconds`, `formatDuration`
- **Test :** `parameter-effects.test.ts` (« F-ADM-04 ») ; `SimulationSettingsPage.test.tsx` (6 min 30 s, puis 23 s)
- **Affichage :** ligne « Effet : … » sous la vitesse du rejeu (onglet « Mode et rejeu »).

## Stratégies et backtesting (F-STR)

Les mesures d'un backtest réutilisent celles du risque d'un portefeuille, appliquées à la courbe de valeur de la stratégie : rendements simples et volatilité annualisée (F-RSK-01), Sharpe (F-RSK-05, avec un taux sans risque **nul**, ADR-021 D4) et drawdown maximal (F-RSK-06). Les exécutions passent par le modèle unique du trading manuel (F-TRD-04 à F-TRD-07). Les indicateurs des règles sont ceux de l'analyse technique (F-ANA-01, F-ANA-02, F-ANA-04), plus le momentum (F-STR-01).

### F-STR-01 — Momentum

- **Exigences :** ANA-04.
- **Définition :** variation du cours de clôture $C$ sur $n$ séances, en fraction :

  $$ M_n(t) = \frac{C(t)}{C(t-n)} - 1 $$

  Non défini tant que $t < n$ (aucune valeur inventée).
- **Hypothèses et limites :** cours non ajustés des dividendes (comme l'historique, ADR-007 D9) ; une stratégie de momentum est investie tant que $M_n(t) > 0$.
- **Source :** Jegadeesh et Titman (1993), *Returns to Buying Winners and Selling Losers*, Journal of Finance.
- **Exemple calculé à la main :** clôtures 10, 11, 12, 9 et $n = 2$ : $M_2(2) = 12/10 - 1 = $ **+20 %** ; $M_2(3) = 9/11 - 1 = $ **−18,18 %**.
- **Implémentation :** `market-engine app/domain/backtest/rules.py::momentum`
- **Test :** `test_rules.py::test_momentum_is_the_change_over_the_period` ; causalité : `test_look_ahead.py::test_every_indicator_is_causal`

### F-STR-02 — Rendement annualisé composé

- **Exigences :** ANA-05.
- **Définition :** pour un rendement $R$ sur $n$ séances (`simpleReturn` de la courbe de valeur) :

  $$ R_{\text{an}} = (1 + R)^{252/n} - 1 $$

  Aucun si $n = 0$ ou si la valeur finale est nulle ($R = -1$).
- **Convention de comptage (AUD-19, ADR-107 D13) :** la courbe commence au capital de départ $K$, puis une valeur par séance $V_1, \dots, V_n$ (clôture) ; $n$ est le nombre de séances, soit le nombre de rendements $V_1/K - 1, V_2/V_1 - 1, \dots$ ; le premier se mesure depuis le capital (souvent nul : rien n'est encore investi à la première clôture). Les mêmes $n$ rendements servent à la volatilité et au ratio de Sharpe. Sur 501 séances, compter 500 rendements au lieu de 501 change un rendement annualisé de 21 % d'environ 0,05 point.
- **Hypothèses et limites :** 252 séances par an (`TRADING_DAYS_PER_YEAR`) ; sur une période courte, l'annualisation amplifie fortement le rendement : il est toujours montré à côté du rendement de la période.
- **Source :** CFA Institute, *GIPS* (2020), rendement annualisé géométrique.
- **Exemple calculé à la main :** +21 % en 126 séances (une demi-année) : $1{,}21^{2} - 1 = $ **+46,41 %** par an ; −19 % en 504 séances (deux ans) : $0{,}81^{1/2} - 1 = $ **−10 %** par an.
- **Implémentation :** `market-engine app/domain/backtest/metrics.py::annualized_return`
- **Test :** `test_hand_calculated.py::test_annualized_return_compounds_over_252_sessions`

### F-STR-03 — Backtest journalier sans biais d'anticipation

- **Exigences :** ANA-03, ANA-04, ANA-05.
- **Définition :** pour chaque séance $t$ de la période :
  1. l'ordre décidé la veille s'exécute à l'**ouverture** $O(t)$, par `simulate_execution` (fourchette F-TRD-04, impact F-TRD-05, frais F-TRD-06, quantité exécutable F-TRD-07), comme un ordre au marché du trading manuel ;
  2. à la **clôture**, la stratégie décide avec les seules valeurs connues jusqu'à $t$ ;
  3. la valeur du portefeuille est $V(t) = L(t) + q(t)\,C(t)$ (liquidités et titres au cours de clôture).

  À l'achat, la quantité est le plus grand nombre de lots payables au prix acheteur, frais compris :

  $$ q = \left\lfloor \frac{L}{O\,(1 + s/2)\,(1 + f)\;\ell} \right\rfloor \ell $$

  ($s$ fourchette et $f$ frais en fraction, $\ell$ quotité), réduite lot par lot si l'impact rend l'achat plus cher que $L$. Stop-loss et take-profit se jugent à la clôture sur le prix moyen d'entrée $P$ : vente le lendemain si $C(t) \le P(1 - \text{SL})$ ou $C(t) \ge P(1 + \text{TP})$ ; ce sont ceux de la stratégie ou, à défaut, ceux communs au backtest (ADR-021 D11), jamais pour l'achat-conservation.
- **Hypothèses et limites :** position longue seulement ; un achat limité par le volume quotidien n'est pas complété ensuite ; la dernière séance ne décide plus rien (position restante valorisée au dernier cours) ; les frais de garde, dividendes et intérêts sur les liquidités ne sont pas comptés.
- **Source :** Bailey, Borwein, López de Prado et Zhu (2014), *Pseudo-Mathematics and Financial Charlatanism: The Effects of Backtest Overfitting*, Notices of the AMS ; López de Prado (2018), *Advances in Financial Machine Learning*, ch. 11-12 (biais d'anticipation).
- **Exemple calculé à la main :** achat-conservation, 10 000 au départ, fourchette 20 pb, frais 10 pb, sans impact ; séances (ouverture, clôture) : (100, 100), (100, 110), (110, 99), (99, 121).
  - Séance 1 : décision d'acheter, rien n'est exécuté ; $V = $ **10 000**.
  - Séance 2 : prix acheteur $100 \times 1{,}001 = 100{,}10$ ; $q = \lfloor 10\,000 / (100{,}10 \times 1{,}001) \rfloor = 99$ ; montant 9 909,90, frais 9,9099 ; $L = 80{,}1901$ ; $V = 80{,}1901 + 99 \times 110 = $ **10 970,1901**.
  - Séance 3 : $V = 80{,}1901 + 99 \times 99 = $ **9 881,1901** ; séance 4 : $V = 80{,}1901 + 99 \times 121 = $ **12 059,1901**.
  - Rendement **+20,591901 %** ; drawdown maximal $1\,089 / 10\,970{,}1901 = $ **9,93 %** ; 1 transaction, frais **9,9099**, fourchette **9,90**.
- **Implémentation :** `market-engine app/domain/backtest/engine.py::run_strategy`, garde `past.py::PastSeries` ; protections communes `rules.py::with_common_protections`
- **Test :** `test_hand_calculated.py` (exemple ci-dessus, décision à la clôture exécutée à l'ouverture suivante, stop-loss, achat limité par le volume) ; `test_look_ahead.py` (aucune décision ne change quand les cours qui la suivent changent, pour chaque stratégie de la bibliothèque ; un indicateur qui lit le futur fait échouer ce contrôle ; une lecture du lendemain lève `LookAheadError`) ; `test_backtests_integration.py` (sur une vraie base : valeur finale = liquidités + quantité × dernier cours ; protections communes appliquées à chaque stratégie sauf la référence, hors bornes refusées) ; `test_rules.py` (protections de la stratégie prioritaires)

### F-STR-04 — Courbe en base 100 (comparaison de backtests)

- **Exigences :** UI-09, ANA-05.
- **Définition :** pour une stratégie de capital de départ $K$ et de valeur $V(t)$ à la clôture de la séance $t$ (F-STR-03) :

  $$ I(t) = \frac{V(t)}{K} \times 100 $$

  $I = 100$ au départ ; $I = 112$ veut dire +12 % depuis le départ, frais compris. Sur un graphique de plusieurs backtests, les séances sont l'union de leurs périodes ; une courbe n'a pas de valeur hors de la sienne (aucune valeur inventée).
- **Unité :** indice sans unité (affiché à une décimale : « 112,1 »).
- **Source :** méthode usuelle des indices de performance (base 100 à une date de référence), par exemple la présentation des indices boursiers par Euronext ou S&P Dow Jones Indices.
- **Exemple calculé à la main :** $K = 10\,000$, $V = 10\,970{,}19$ puis $11\,210$ : $I = $ **109,7019** puis **112,1** ; un second backtest de $K = 5\,000$ qui commence une séance plus tard, $V = 5\,000$ puis $5\,600$ : pas de valeur le premier jour, puis **100** et **112**.
- **Implémentation :** `apps/web src/features/my-analyses/utils/comparison.ts::baseHundredCurves` (affichage seulement : nombres à virgule flottante, CLAUDE.md §9)
- **Test :** `comparison.test.ts` (exemple ci-dessus)

### F-STR-05 — Ratio de couverture de variance minimale

- **Exigences :** FOR-04.
- **Définition :** sur les rendements simples journaliers de la position A et de l'instrument de couverture B, pendant l'estimation : $h^* = \dfrac{\text{cov}(r_A, r_B)}{\text{var}(r_B)} = \rho\,\dfrac{\sigma_A}{\sigma_B}$ (estimateurs sans biais) ; unités de B à vendre le jour de la couverture $N = \text{arrondi}\!\left(h^*\,\dfrac{V}{P_B(t_0)}\right)$ (négatif : à acheter) ; part de la variance supprimée pendant l'estimation : $\rho^2$.
- **Hypothèses et limites :** A et B cotés dans la même devise ; le lien estimé est supposé durer (F-STR-06 le vérifie) ; couverture fixe, sans réajustement ; ni frais ni coût d'emprunt des titres vendus. Un historique synthétique est tiré pour chaque instrument indépendamment des autres : la corrélation y est nulle par construction, l'écran le dit.
- **Source :** Hull, *Options, Futures and Other Derivatives*, ch. 3 (« minimum variance hedge ratio »).
- **Exemple calculé à la main :** $r_A = (2, -1, 3, 0)\,\%$, $r_B = (1, -1, 2, 0)\,\%$ : écarts à la moyenne $(1, -2, 2, -1)$ et $(0{,}5, -1{,}5, 1{,}5, -0{,}5)$ ; cov $= 7/3$, var$_B = 5/3$, var$_A = 10/3$ (en $10^{-4}$) : $h^* =$ **1,4**, $\rho = 7/\sqrt{50} = 0{,}98995$, $\rho^2 =$ **0,98** ; pour $V = 10\,000$ et $P_B = 50$ : **280** unités à vendre.
- **Implémentation :** `market-engine/app/domain/hedging.py::estimate_hedge`, `hedge_units` ; service `services/hedge_lab_service.py`
- **Test :** `tests/domain/test_hedging.py`, `tests/integration/test_hedge_lab_integration.py` (KO suit PEP à 0,6 : $h^* = 0{,}6$, 60 PEP à vendre)
- **Affichage :** Académie › Stratégies avancées › Couverture (« Ratio de couverture », « Couverture posée le… »).

### F-STR-06 — Efficacité d'une couverture vérifiée hors échantillon

- **Exigences :** FOR-04.
- **Définition :** la dernière année de séances communes est coupée en deux moitiés de rendements ; $h^*$ est estimé sur la première, la couverture posée le jour du milieu $t_0$ et gardée sur la seconde. Valeur seule $U(t) = \dfrac{V}{P_A(t_0)}\,P_A(t)$ ; valeur couverte $W(t) = U(t) - N\,(P_B(t) - P_B(t_0))$ ; variance retirée $= 1 - \dfrac{\text{var}(\Delta W)}{\text{var}(\Delta U)}$ sur les variations journalières (négative : la couverture a ajouté du risque) ; volatilité annualisée $= \dfrac{s(\Delta)\sqrt{252}}{V}$ ; pire journée $= \min \Delta$.
- **Pourquoi hors échantillon :** sur la période d'estimation, la variance retirée vaut $\rho^2$ par construction ; seule une période que l'estimation n'a pas vue dit si le lien a tenu.
- **Exemple calculé à la main :** A : 100 → 102 → 100,98 (100 unités pour 10 000) ; B : 50 → 50,5 → 50 ; 280 B vendus. Seule : 10 000, 10 200, 10 098 ; couverte : 10 000, 10 060, 10 098. Variations $+200, -102$ (variance $2 \times 151^2 = 45\,602$) et $+60, +38$ (variance 242) : variance retirée $1 - 242/45\,602 =$ **99,47 %** ; pire journée **−102** seule, **+38** couverte.
- **Implémentation :** `hedging.py::verify_hedge`, `split_sessions` ; `hedge_lab_service.py`
- **Test :** `test_hedging.py` (exemple ci-dessus ; une mauvaise couverture ajoute du risque), `test_hedge_lab_integration.py`
- **Affichage :** courbes « Position seule » et « Position couverte », tableau « Le risque, avec et sans couverture », ligne « À retenir ».

### F-STR-07 — Modèle d'une paire et écart réduit

- **Exigences :** FOR-04.
- **Définition :** sur les seules séances de formation, moindres carrés $\ln A = \alpha + \beta \ln B$ ; écart $s_t = \ln A_t - \beta \ln B_t$, de moyenne $m$ et d'écart-type $e$ (sans biais, $n - 1$) ; chaque jour ensuite, écart réduit $z_t = (s_t - m)/e$. Une paire sans lien positif ($\beta \le 0$) ou un cours immobile ne donne aucun modèle (le job échoue avec une explication).
- **Hypothèses et limites :** aucun test de cointégration : le modèle suppose que l'écart revient à sa moyenne, ce que la période de trading confirme ou non ; $\beta$, $m$, $e$ fixés à la fin de la formation, jamais réestimés (aucun biais d'anticipation).
- **Source :** Gatev, Goetzmann et Rouwenhorst (2006), « Pairs Trading: Performance of a Relative-Value Arbitrage Rule » ; Vidyamurthy, *Pairs Trading* (2004), ch. 5.
- **Exemple calculé à la main :** $\ln B = (0, 1, 2, 3)$, $\ln A = (0, 2, 3, 5)$ : $\beta = 8/5 =$ **1,6**, $\alpha = 2{,}5 - 1{,}6 \times 1{,}5 =$ **0,1** ; écart $(0\,;\,0{,}4\,;\,-0{,}2\,;\,0{,}2)$, moyenne **0,1**, écart-type $\sqrt{0{,}2/3} =$ **0,2582**. Avec $\beta = 1$, $m = 0$, $e = 0{,}1$, A à 125 et B à 100 : $z = \ln(1{,}25)/0{,}1 =$ **2,23**.
- **Implémentation :** `market-engine/app/domain/pairs/model.py::estimate_pair`, `PairModel.z_score`
- **Test :** `tests/domain/pairs/test_pairs.py` (« TestModel »)
- **Affichage :** Académie › Stratégies avancées › Trading de paires (« Le modèle de la paire », graphique « L'écart réduit et ses seuils »).

### F-STR-08 — Backtest de trading de paires

- **Exigences :** FOR-04, ANA-03 (mêmes règles de temps), UI-09.
- **Définition :** décision à la clôture $t$ avec $z_t$, exécution à l'ouverture de $t + 1$, jambe par jambe, par le modèle d'exécution unique (F-TRD-*). À plat et autorisée à entrer : $z_t \ge z_e$ (seuil d'entrée) → vendre A, acheter B ; $z_t \le -z_e$ → acheter A, vendre B. En position : sortie quand l'écart est revenu ($|z_t| \le z_s$ du bon côté), arrêt quand il s'emballe ($|z_t| \ge z_a$ du mauvais côté). **Après un arrêt, aucune entrée tant que $|z| > z_s$.** Taille à l'ouverture : $q_A = \lfloor 0{,}5\,V / P_A \rfloor$ lots, $q_B = \lfloor \beta\,q_A P_A / P_B \rfloor$ lots. Valeur à la clôture $= $ liquidités $+ q_A P_A + q_B P_B$ (quantités négatives : vendues à découvert). Référence : la moitié du capital sur chaque instrument, achetée à la première ouverture, gardée (CLAUDE.md §10). Mesures : celles de F-STR-02, F-RSK-01, F-RSK-05, F-RSK-06, sur la courbe de valeur (`measure_curve`).
- **Hypothèses et limites :** ventes à découvert sans dépôt de garantie ni coût d'emprunt ; ni dividendes ni intérêts ; deux instruments de même devise ; une fermeture partielle (volume du jour) se termine les jours suivants.
- **Exemple calculé à la main (sans frais, $\beta = 1$, $m = 0$, $e = 0{,}1$, B à 100, capital 10 000) :** A 100 → 125 ($z = 2{,}23$) : 40 A vendus à 125, 50 B achetés à 100 ; A → 104 ($z = 0{,}39$) : sortie à 104, gain $40 \times 21 =$ **840** (valeur 10 840). A → 80 ($z = -2{,}23$) : 62 A achetés, 49 B vendus ; A → 98 : gain $62 \times 18 =$ **1 116**. A → 125 puis 160 ($z = 4{,}70$) : arrêt, perte $40 \times 35 =$ **1 400**. Après cet arrêt, A à 130 puis 135 ($z = 2{,}62$ et $3{,}00$) : aucune entrée ; A à 103 ($z = 0{,}30$) puis 125 : nouvelle entrée.
- **Défaut trouvé et corrigé (03/11/2026) :** sans la règle « après un arrêt, attendre le retour de l'écart », l'or contre l'argent sur deux ans (lien rompu, $z$ jamais sous 0,57) donnait 98 entrées et 97 arrêts, un jour sur deux ; avec elle, une entrée et un arrêt.
- **Implémentation :** `market-engine/app/domain/pairs/engine.py::run_pairs`, `run_reference` ; `services/pairs_backtest_service.py` ; mesures `backtest/metrics.py::measure_curve`
- **Test :** `tests/domain/pairs/test_pairs.py` (exemples ci-dessus ; frais payés sur chaque jambe ; référence achetée dans son budget malgré un fort impact ; aucune décision ne change quand les cours qui la suivent changent, avec hypothesis), `tests/integration/test_pairs_backtests_integration.py`
- **Affichage :** courbes « la paire contre l'achat-conservation », tableau des mesures, exécutions, « Mes analyses ».

### F-STR-09 — Positions refermées au coût moyen

- **Exigences :** EXT-34.
- **Définition :** les exécutions d'une stratégie sont lues dans l'ordre. Un achat ajoute $q$ titres et son coût $C \mathrel{+}= N + f$ (montant $N = q \times$ prix exécuté, **fourchette et impact déjà compris** ; courtage $f$). Une vente de $q_v \le Q$ titres referme une position au coût moyen $\bar c = C / Q$ : résultat $R = N_v - f_v - \bar c\,q_v$ ; puis $Q \mathrel{-}= q_v$, $C \mathrel{-}= \bar c\,q_v$. La position est refermée quand $Q = 0$ ; la meilleure et la pire opération sont celles de plus grand et de plus petit $R$.
- **Correction (EXT-237, 23/11/2026) :** jusque-là, $f$ comptait aussi la fourchette et l'impact, déjà dans $N$ : ils étaient retirés deux fois. Les liquidités du backtest (F-STR-03) ne retirent que le courtage ; désormais, pour une stratégie qui finit en liquidités, $\sum R$ = valeur finale − capital (test `test_closed_results_add_up_to_the_change_in_value_of_a_real_run`, qui échoue sans la correction).
- **Unité :** devise de cotation de l'instrument.
- **Exemple calculé à la main :** 10 titres achetés au prix exécuté 100 (courtage 1 : coût 1 001, $\bar c = 100{,}10$), vendus à 110 (courtage 1) : $R = 1\,100 - 1 - 1\,001 =$ **+98** ; 10 achetés à 105 (coût 1 051), vendus à 100 : $R = 1\,000 - 1 - 1\,051 =$ **−52**.
- **Implémentation :** `market-engine/app/domain/backtest/explanation.py::round_trips`
- **Test :** `tests/domain/backtest/test_explanation.py`

### F-STR-10 — Variation mensuelle de la valeur

- **Exigences :** EXT-34, EXT-237 (rendement par mois publié dans la réponse du backtest).
- **Définition :** $V_m$ la valeur à la dernière séance du mois $m$, $V_0 = K$ le capital de départ : $r_m = V_m / V_{m-1} - 1$. Les mois décisifs sont ceux de plus grand et de plus petit $r_m$ ; il en faut au moins deux.
- **Convention (EXT-237) :** le premier et le dernier mois de la période peuvent être partiels (ils commencent ou finissent avec elle) ; ils sont donnés tels quels, avec leur dernière séance.
- **Unité :** fraction (affichée en %, à une décimale, avec son signe).
- **Exemple calculé à la main :** $K = 10\,000$ ; fins de mois 10 050, 10 096, 10 042 : $r = $ **+0,5 %**, **+0,46 %**, **−0,53 %** ; le plus favorable : janvier ; le plus défavorable : mars.
- **Implémentation :** `explanation.py::monthly_changes` ; publiée par `performance.py::measure_performance`
- **Test :** `test_explanation.py`, `test_performance.py`

### F-STR-11 — Plus forte baisse : sommet, creux, reprise

- **Exigences :** EXT-34 (renforce F-RSK sur le drawdown maximal).
- **Définition :** pour chaque séance, $P_t = \max_{s \le t} V_s$ et $d_t = 1 - V_t / P_t$. La plus forte baisse est $\max_t d_t$ ; son sommet est la séance de $P_t$, son creux la séance $t$ ; la reprise est la première séance après le creux où $V \ge P$ (aucune : « pas retrouvé son sommet »). Le rapport dit aussi si la stratégie était investie au creux (quantité détenue $> 0$).
- **Unité :** fraction positive (une baisse de 25 % vaut 0,25).
- **Exemple calculé à la main :** sommet 10 096 le 27/02, creux 10 042 le 31/03 : $d = 1 - 10\,042 / 10\,096 =$ **0,53 %**, jamais reprise, en liquidités au creux.
- **Implémentation :** `explanation.py::deepest_drawdown`
- **Test :** `test_explanation.py`

### F-STR-12 — Conclusion du rapport expliqué

- **Exigences :** EXT-34.
- **Définition :** avec $\Delta = 100\,(R_s - R_{ref})$ l'écart de rendement en points avec l'achat-conservation du même backtest, et $D_s < D_{ref}$ (baisse maximale plus faible) :
  - $|\Delta| < 1$ : « à peu près autant » (avec ou sans meilleure protection) ;
  - $\Delta \ge 1$ : « mieux, avec des baisses moins fortes » si $D_s < D_{ref}$, sinon « plus, au prix de baisses plus fortes » ;
  - $\Delta \le -1$ : « moins, mais a mieux protégé » si $D_s < D_{ref}$, sinon « moins bien sur les deux ».
  Toujours suivie de « Sur le passé seulement : ce n'est pas une promesse pour l'avenir. »
- **Exemple calculé à la main :** $R_s = +0{,}42\,\%$, $R_{ref} = +8\,\%$ : $\Delta = -7{,}6$ ; $D_s = 0{,}53\,\% < 12\,\%$ : « a moins rapporté que garder le titre, mais a mieux protégé le capital dans les baisses ».
- **Implémentation :** `explanation.py::conclusion_of`
- **Test :** `test_explanation.py`, `tests/test_backtest_report.py` (phrases dans le PDF)


### F-STR-13 — Positions refermées : taux de réussite, gains et pertes moyens, facteur de profit

- **Exigences :** EXT-237 (métriques demandées pour la page Stratégies, EXT-236).
- **Définition :** une **position** va d'un achat à la vente qui ramène la quantité détenue à zéro ; le moteur n'achète qu'en liquidités et ne vend qu'en totalité, sauf quand le volume du jour limite la vente : elle se fait alors en plusieurs séances, et ces ventes forment **une** position. Son résultat $R_i$ est la somme des $R$ de ses ventes (F-STR-09), net du courtage, de la fourchette et de l'impact. Avec $n$ positions refermées, $G$ l'ensemble des gagnantes ($R_i > 0$) et $P$ celui des perdantes ($R_i < 0$) :
  - taux de réussite $= |G| / n$ ; un résultat nul n'est ni gagnant ni perdant mais compte dans $n$ ;
  - gain moyen $= \sum_{G} R_i / |G|$ ; perte moyenne $= \sum_{P} R_i / |P|$ (nombre négatif) ;
  - meilleure et pire position : $\max R_i$, $\min R_i$ ;
  - facteur de profit $= \sum_{G} R_i \,/\, \left|\sum_{P} R_i\right|$.
- **Conventions :** une position **encore ouverte** à la dernière séance n'est pas comptée (son résultat n'est pas réalisé ; sa valeur est dans la courbe) : la réponse le signale (`hasOpenPosition`). Sans position refermée, aucune de ces mesures n'est définie (null, « aucune position refermée ») ; sans position perdante, le facteur de profit n'est pas défini (division par zéro), il n'est pas remplacé par un grand nombre. L'achat-conservation n'a jamais de position refermée.
- **Non calculés :** ratio de Calmar et facteur de récupération, faute de définition fixée dans le projet (période de mesure du rendement, annualisation) ; tableau par scénario de marché : le moteur ne découpe pas un backtest en scénarios.
- **Unité :** devise de cotation (montants, au centime dans la réponse) ; fraction (taux de réussite) ; nombre sans unité (facteur de profit).
- **Exemple calculé à la main :** 10 titres par position, courtage 1 par ordre, prix exécutés. P1 : achat 100 (coût 1 001), vente 110 (1 099) : **+98**. P2 : achat 105 (coût 1 051, $\bar c = 105{,}10$), vendue en deux fois à 100 : 4 titres ($400 - 1 - 420{,}40 = -21{,}40$) puis 6 ($600 - 1 - 630{,}60 = -31{,}60$) : **−53**, une seule position. P3 : achat 50 (501), vente 54 (539) : **+38**. P4 : achat 60, ouverte à la fin, non comptée. Donc $n = 3$, taux de réussite $2/3 =$ **66,7 %**, gain moyen $(98 + 38)/2 =$ **68**, perte moyenne **−53**, meilleure **+98**, pire **−53**, facteur de profit $136 / 53 =$ **2,57**.
- **Implémentation :** `market-engine/app/domain/backtest/performance.py::position_statistics`, `closed_position_results`
- **Test :** `tests/domain/backtest/test_performance.py`, `tests/integration/test_backtests_integration.py`

### F-STR-14 — Série de drawdown

- **Exigences :** EXT-237.
- **Définition :** $K$ le capital de départ, $V_t$ la valeur à la clôture de la séance $t$ (F-STR-03), $P_t = \max(K, \max_{s \le t} V_s)$ : $d_t = 1 - V_t / P_t$, une valeur par point de la courbe. Son maximum est le drawdown maximal déjà publié (F-RSK-06, calculé sur $K, V_1, \dots, V_n$) ; aucun champ nouveau pour ce maximum.
- **Différence avec F-STR-11 :** F-STR-11 (rapport expliqué) part de la première valeur de la courbe, F-STR-14 du capital de départ, comme F-RSK-06 : c'est la série dont le maximum est le chiffre affiché.
- **Unité :** fraction positive (0,25 = 25 % sous le plus haut), arrondie au millionième dans la réponse.
- **Exemple calculé à la main :** $K = 100$ ; valeurs 95, 105, 84, 105, 110 ; plus hauts 100, 105, 105, 105, 110 : $d = $ **0,05 ; 0 ; 0,20 ; 0 ; 0** ; maximum 0,20 = drawdown maximal de (100, 95, 105, 84, 105, 110).
- **Implémentation :** `market-engine/app/domain/backtest/performance.py::drawdown_series`
- **Test :** `tests/domain/backtest/test_performance.py`
## Académie (F-EDU)

Schémas interactifs des leçons (ADR-023 D4) : des formules d'une ligne recalculées dans l'interface à chaque mouvement de curseur, pour illustrer. Nombres à virgule flottante, affichage seulement (CLAUDE.md §9) ; les pourcentages arrivent comme dans la leçon (5 pour 5 %). Chaque exemple est celui de la leçon, calculé à la main.

### F-EDU-01 — Achat au marché dans un carnet d'ordres

- **Exigences :** FOR-01.
- **Définition :** les niveaux vendeurs $(p_i, q_i)$ triés du moins cher au plus cher sont pris tour à tour : $x_i = \min(Q_{\text{reste}}, q_i)$ ; montant $M = \sum x_i p_i$, prix moyen $\bar p = M / \sum x_i$, dernier cours = prix du dernier niveau touché.
- **Hypothèses et limites :** carnet figé pendant l'achat ; sans frais ni fourchette (leçon « Ce qui se passe sur un marché ») ; ce qui dépasse l'offre reste non servi.
- **Source :** fonctionnement usuel d'un carnet d'ordres à priorité prix (par exemple les règles de négociation d'Euronext ou de la BVMT).
- **Exemple calculé à la main :** 200 à 18,50 puis 300 à 18,55, achat de 300 : $200 \times 18{,}50 + 100 \times 18{,}55 = $ **5 555**, prix moyen **18,517**, dernier cours **18,55**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::marketBuyFill`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-01 »)
- **Affichage :** schéma de la leçon « Ce qui se passe sur un marché » : quantité achetée, prix moyen payé, montant, dernier cours après l'achat.

### F-EDU-02 — Rendement total d'une action

- **Exigences :** FOR-02.
- **Définition :** $G = q\,(P_v - P_a + D)$ ; $R = (P_v - P_a + D) / P_a$.
- **Hypothèses et limites :** avant frais et impôts ; dividende reçu une fois.
- **Source :** définition usuelle du rendement total (plus-value et revenu).
- **Exemple calculé à la main :** 50 actions, achat 20, vente 22, dividende 0,80 : $G = 50 \times 2{,}80 = $ **140**, $R = $ **+14 %**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::totalReturn`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-02 »)
- **Affichage :** schéma de la leçon fiche « les actions ».

### F-EDU-03 — Prix d'une obligation à coupon annuel

- **Exigences :** FOR-02, FOR-01.
- **Définition :** $P = \sum_{t=1}^{n} \dfrac{c\,N}{(1+r)^t} + \dfrac{N}{(1+r)^n}$ ($c$ coupon, $r$ taux du marché, $n$ années).
- **Hypothèses et limites :** coupon annuel, date de coupon juste passée, même taux pour toutes les échéances ; le prix des obligations du simulateur suit F-MKT (courbe du jour).
- **Source :** Hull, *Options, Futures and Other Derivatives*, ch. 4 (évaluation d'une obligation).
- **Exemple calculé à la main :** $N = 1\,000$, $c = 5\,\%$, $n = 3$ : à $r = 5\,\%$, **1 000** (au pair) ; à $r = 6\,\%$ : $47{,}17 + 44{,}50 + 881{,}60 = $ **973,27**. À 10 ans, coupon 4 %, $r = 6\,\%$ : **852,80**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::bondPrice`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-03 ») ; `LessonPage.test.tsx` et parcours `academy.spec.ts` (973,27 à 6 %)
- **Affichage :** schéma de la leçon fiche « les obligations », « Taux, inflation et marchés ».

### F-EDU-04 — Exposition à une matière première

- **Exigences :** FOR-02.
- **Définition :** $E = p \times u \times n$ ; gain $= E \times \Delta\%$.
- **Hypothèses et limites :** sans effet de levier ni appel de marge.
- **Source :** définition d'une position sur contrat à terme (valeur notionnelle).
- **Exemple calculé à la main :** 1 contrat de 1 000 barils à 75 USD, $+4\,\%$ : $E = $ **75 000 USD**, gain **3 000 USD**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::commodityExposure`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-04 »)
- **Affichage :** schéma de la leçon fiche « les matières premières ».

### F-EDU-05 — Valeur d'un montant en devise étrangère

- **Exigences :** FOR-02.
- **Définition :** $S' = S(1 + \Delta\%)$ ; valeur $= A \times S'$ ; gain $= A\,(S' - S)$.
- **Hypothèses et limites :** sans fourchette de change.
- **Source :** définition du taux de change direct (devise de cotation par unité de devise de base).
- **Exemple calculé à la main :** 1 000 EUR, EUR/TND 3,40, $+2\,\%$ : $S' = $ **3,468**, valeur **3 468 TND**, gain **68 TND**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::currencyValue`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-05 »)
- **Affichage :** schéma de la leçon fiche « les devises ».

### F-EDU-06 — Fourchette et coût d'un aller-retour

- **Exigences :** FOR-01.
- **Définition :** $m = (b + a)/2$ ; fourchette $a - b$ ; en points de base $(a - b)/m \times 10\,000$ ; aller-retour $q\,(a - b)$.
- **Hypothèses et limites :** prix acheteur et vendeur inchangés entre l'achat et la vente.
- **Source :** définition usuelle de la fourchette (bid-ask spread).
- **Exemple calculé à la main :** 71,20 / 71,26, 100 actions : **0,06**, **8,4 pb**, **6 USD**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::spreadCost`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-06 »)
- **Affichage :** schéma de la leçon « Lire un prix ».

### F-EDU-07 — Exécution immédiate d'un ordre à cours limité

- **Exigences :** FOR-01.
- **Définition :** achat : exécutable si $L \ge P$ ; vente : si $L \le P$ ; mouvement attendu $(L - P)/P$.
- **Hypothèses et limites :** le dernier cours tient lieu de prix vendeur et acheteur.
- **Source :** règle d'exécution d'un ordre à cours limité.
- **Exemple calculé à la main :** cours 71,23, achat limité à 70 : en attente, mouvement attendu **−1,73 %** ; limité à 72 : exécuté tout de suite.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::limitOrderStatus`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-07 ») ; `LessonPage.test.tsx` (le curseur de la limite)
- **Affichage :** schéma de la leçon « Passer son premier ordre ».

### F-EDU-08 — Gain réalisé et gain latent d'une position

- **Exigences :** FOR-01.
- **Définition :** réalisé $= v\,(P - \bar P)$ ; latent $= (q - v)(P - \bar P)$ ($v$ quantité vendue au cours $P$, $\bar P$ prix moyen).
- **Hypothèses et limites :** vente au cours du moment, sans frais.
- **Source :** définition du P&L réalisé et latent (voir aussi F-PRF).
- **Exemple calculé à la main :** 20 actions à 71, cours 74, 5 vendues : réalisé **15**, latent **45**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::positionPnl`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-08 »)
- **Affichage :** schéma de la leçon « Suivre son portefeuille ».

### F-EDU-09 — Variation typique d'une séance

- **Exigences :** FOR-01.
- **Définition :** $\sigma_j = \sigma_a / \sqrt{252}$ ; variation typique $= P\,\sigma_j$ ; plage à 95 % $= \pm 1{,}96\,\sigma_j$.
- **Hypothèses et limites :** loi normale pour la plage (les fortes variations sont plus fréquentes en réalité, dit la leçon).
- **Source :** annualisation par la racine du temps (CLAUDE.md §9).
- **Exemple calculé à la main :** $P = 100$, $\sigma_a = 20\,\%$ : $\sigma_j = $ **1,26 %**, **1,26 TND**, plage **±2,47 %**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::dailyRange`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-09 »)
- **Affichage :** schéma de la leçon « Volatilité et drawdown ».

### F-EDU-10 — Seuils d'un stop-loss et d'un take-profit

- **Exigences :** FOR-01, RSK-03.
- **Définition :** $S = P_0(1 - s)$, $T = P_0(1 + t)$ ; perte limitée $q(P_0 - S)$, gain visé $q(T - P_0)$, rapport gain sur risque.
- **Hypothèses et limites :** exécution au seuil, sans écart brutal (la leçon le précise) ; le déclenchement réel est F-TRD-12.
- **Source :** définition usuelle des ordres stop-loss et take-profit.
- **Exemple calculé à la main :** 50 actions à 40, $s = 5\,\%$, $t = 10\,\%$ : **38** et **44**, perte **100**, gain **200**, rapport **2**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::protectionLevels`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-10 »)
- **Affichage :** schéma de la leçon « Se protéger ».

### F-EDU-11 — Volatilité d'un portefeuille de deux actifs

- **Exigences :** FOR-01.
- **Définition :** $\sigma_p = \sqrt{w^2 \sigma_A^2 + (1-w)^2 \sigma_B^2 + 2 w (1-w) \rho\, \sigma_A \sigma_B}$.
- **Hypothèses et limites :** corrélation constante ; deux actifs seulement.
- **Source :** Markowitz (1952), *Portfolio Selection*, Journal of Finance.
- **Exemple calculé à la main :** $\sigma_A = 20\,\%$, $\sigma_B = 30\,\%$, $w = 50\,\%$ : $\rho = 1$ → **25 %** ; $\rho = 0$ → **18,0 %** ; $\rho = -0{,}5$ → **13,2 %**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::twoAssetVolatility`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-11 »)
- **Affichage :** schéma de la leçon « Diversifier ».

### F-EDU-12 — Coût d'un ordre et d'une année d'ordres

- **Exigences :** FOR-01, TRD-02.
- **Définition :** par ordre $= A\,(f + s/2)$ (en points de base) ; par an $= n \times$ par ordre.
- **Hypothèses et limites :** sans glissement ; le vrai modèle est F-TRD-04 à F-TRD-06.
- **Source :** celles de F-TRD-04 et F-TRD-06.
- **Exemple calculé à la main :** $A = 5\,000$, $f = 40$ pb, $s = 30$ pb : **27,50** par ordre ; 20 ordres : **550**, soit **11 %**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::tradingCosts`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-12 »)
- **Affichage :** schéma de la leçon « Les coûts d'une opération ».

### F-EDU-13 — Parties d'une bougie

- **Exigences :** FOR-01.
- **Définition :** corps $= |C - O|$ ; mèche haute $= H - \max(O, C)$ ; mèche basse $= \min(O, C) - L$ ; valide si $H \ge \max(O,C)$ et $L \le \min(O,C)$.
- **Hypothèses et limites :** aucune ; une bougie impossible (plus haut sous la clôture…) est signalée, pas dessinée faussement.
- **Source :** définition du chandelier japonais (Nison, *Japanese Candlestick Charting Techniques*, 1991).
- **Exemple calculé à la main :** 10,00 / 10,60 / 9,80 / 10,40 : haussière, corps **0,40**, mèches **0,20** et **0,20**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::candleParts`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-13 »)
- **Affichage :** schéma de la leçon « Lire un graphique en bougies ».

### F-EDU-14 — Moyenne mobile simple d'illustration

- **Exigences :** FOR-01.
- **Définition :** celle de F-ANA-01 : $\text{SMA}_n(t) = \frac{1}{n}\sum_{k=0}^{n-1} C_{t-k}$.
- **Hypothèses et limites :** série synthétique, badge « Synthétique ».
- **Source :** F-ANA-01.
- **Exemple calculé à la main :** clôtures 10 à 14 : SMA 5 = **12**, SMA 3 = **13**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::simpleMovingAverage`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-14 »)
- **Affichage :** schéma de la leçon « Les moyennes mobiles ».

### F-EDU-15 — RSI à partir des moyennes de hausse et de baisse

- **Exigences :** FOR-01.
- **Définition :** celle de F-ANA-02 : $RSI = 100 - 100/(1 + RS)$, $RS = $ hausse moyenne / baisse moyenne ; 100 sans aucune baisse.
- **Hypothèses et limites :** moyennes données (pas de lissage de Wilder ici).
- **Source :** F-ANA-02.
- **Exemple calculé à la main :** 1,20 et 0,60 : $RS = 2$, **66,7**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::relativeStrengthIndex`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-15 »)
- **Affichage :** schéma de la leçon « RSI, MACD et bandes de Bollinger ».

### F-EDU-16 — VaR et Expected Shortfall paramétriques à 1 jour

- **Exigences :** FOR-01, RSK-02.
- **Définition :** $VaR = V\,\sigma_j\,z_\alpha$ ; $ES = V\,\sigma_j\,\varphi(z_\alpha)/(1-\alpha)$ ; $z_{95} = 1{,}645$, $z_{99} = 2{,}326$ (arrondis de la leçon). Positifs : ce sont des pertes.
- **Hypothèses et limites :** loi normale centrée ; la VaR du portefeuille réel est F-RSK-03 à F-RSK-05.
- **Source :** Jorion, *Value at Risk*, 3e éd., 2007, ch. 5.
- **Exemple calculé à la main :** $V = 100\,000$, $\sigma_j = 1{,}5\,\%$ : VaR 95 % **2 467,50**, ES 95 % **3 093**, VaR 99 % **3 489**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::parametricValueAtRisk`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-16 »)
- **Affichage :** schéma de la leçon « La VaR et l'Expected Shortfall » : « VaR 95 % à 1 jour ».

### F-EDU-17 — Ratio de Sharpe d'illustration

- **Exigences :** FOR-01.
- **Définition :** $(R - R_f)/\sigma$ ; sans valeur si $\sigma = 0$.
- **Hypothèses et limites :** annuel ; le ratio du portefeuille réel est F-RSK.
- **Source :** Sharpe (1966), *Mutual Fund Performance*, Journal of Business.
- **Exemple calculé à la main :** 12 %, 16 %, 4 % : **0,50** ; 9 %, 8 %, 4 % : **0,625**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::sharpeRatio`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-17 »)
- **Affichage :** schéma de la leçon « Rendement ajusté au risque ».

### F-EDU-18 — Rendement après coûts d'une stratégie active

- **Exigences :** FOR-01, ANA-05.
- **Définition :** coûts $= n \times c$ (en %) ; net $\approx$ brut $-$ coûts.
- **Hypothèses et limites :** soustraction simple, sans intérêts composés (la leçon le dit).
- **Source :** approximation au premier ordre : $(1 - c)^n \approx 1 - n\,c$ quand le coût $c$ d'un ordre est petit.
- **Exemple calculé à la main :** 15 %, 50 ordres à 25 pb : coûts **12,5 %**, net **2,5 %**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::netReturnAfterCosts`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-18 »)
- **Affichage :** schéma de la leçon « Backtester sans se tromper ».

### F-EDU-19 — Gain d'une option achetée à l'échéance

- **Exigences :** FOR-04.
- **Définition :** call : $\max(S-K, 0) - c$ ; put : $\max(K-S, 0) - p$ ; point mort $K \pm$ prime.
- **Hypothèses et limites :** à l'échéance seulement ; le prix avant l'échéance (Black-Scholes) est calculé par market-engine (F-OPT-01, laboratoire des stratégies avancées).
- **Source :** Hull, *Options, Futures and Other Derivatives*, ch. 10.
- **Exemple calculé à la main :** call 100 payé 4 : à 110 **+6**, à 95 **−4**, point mort **104** ; put 100 payé 3 à 90 : **+7**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::optionPayoff`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-19 »)
- **Affichage :** schéma de la leçon « Les options ».

### F-EDU-20 — Gain d'une stratégie d'options à l'échéance

- **Exigences :** FOR-04.
- **Définition :** call couvert : $(S - S_0) - \max(S - K_h, 0) + c_h$ ; straddle : $|S - K_b| - c_b - p$ ; spread haussier : $\max(S-K_b,0) - \max(S-K_h,0) - c_b + c_h$.
- **Hypothèses et limites :** à l'échéance ; une action par option.
- **Source :** Hull, ch. 12.
- **Exemple calculé à la main :** $S_0 = K_b = 100$, $K_h = 110$, $c_b = 4$, $c_h = 1{,}50$, $p = 3{,}50$ : call couvert à 120 **+11,50**, à 90 **−8,50** ; straddle à 100 **−7,50**, nul à **107,50** ; spread à 120 **+7,50**, à 90 **−2,50**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::strategyPayoff`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-20 »)
- **Affichage :** schéma de la leçon « Stratégies d'options ».

### F-EDU-21 — Résultat d'une exposition couverte

- **Exigences :** FOR-04.
- **Définition :** exposition $= V \times m$ ; couverture $= -h \times V \times m$ ; net $= (1-h)\,V\,m$.
- **Hypothèses et limites :** couverture parfaitement opposée (même sous-jacent).
- **Source :** définition du ratio de couverture (Hull, ch. 3).
- **Exemple calculé à la main :** $V = 34\,000$, $h = 80\,\%$, $m = -3\,\%$ : **−1 020**, **+816**, net **−204**.
- **Implémentation :** `apps/web src/features/academy/utils/diagram-formulas.ts::hedgedResult`
- **Test :** `diagram-formulas.test.ts` (« F-EDU-21 »)
- **Affichage :** schéma de la leçon « Couverture et trading de paires ».

## Options (F-OPT)

Laboratoire des stratégies avancées de l'Académie (FOR-04, ADR-024). Prix de modèle, en nombres à virgule flottante, arrondis à l'affichage : une prime au dix-millième, un montant au centime (`ROUND_HALF_EVEN`).

### F-OPT-01 — Prix de Black-Scholes d'un call et d'un put européens

- **Exigences :** FOR-04.
- **Définition :** $d_1 = \dfrac{\ln(S/K) + (r + \sigma^2/2)\,T}{\sigma\sqrt{T}}$, $d_2 = d_1 - \sigma\sqrt{T}$ ; call $c = S\,N(d_1) - K e^{-rT} N(d_2)$ ; put $p = K e^{-rT} N(-d_2) - S\,N(-d_1)$, avec $N$ la fonction de répartition de la loi normale centrée réduite.
- **Unités :** $S$ et $K$ dans la devise de l'action ; $T$ en années (jours calendaires / 365) ; $r$ taux continu ; $\sigma$ volatilité annualisée.
- **Hypothèses et limites :** option européenne (exercée à l'échéance seulement) ; aucun dividende pendant la durée de l'option ; volatilité et taux constants ; cours log-normal ; ni frais ni fourchette sur l'option.
- **Source :** Black et Scholes (1973) ; Hull, *Options, Futures and Other Derivatives*, ch. 15.
- **Exemple calculé à la main (Hull, exemple 15.6) :** $S = 42$, $K = 40$, $r = 10\,\%$, $\sigma = 20\,\%$, $T = 0{,}5$ : $d_1 = (0{,}04879 + 0{,}06) / 0{,}14142 = 0{,}7693$, $d_2 = 0{,}6278$ ; call **4,76**, put **0,81**. Parité call-put vérifiée sur des marchés tirés au hasard : $c - p = S - K e^{-rT}$.
- **Implémentation :** `market-engine/app/domain/options/black_scholes.py::option_price`, `d1_d2`
- **Test :** `tests/domain/options/test_black_scholes.py` (exemple de Hull, parité call-put avec hypothesis)
- **Affichage :** Académie › Stratégies avancées, colonne « Prime ou cours » des jambes.

### F-OPT-02 — Sensibilités d'une option (grecques)

- **Exigences :** FOR-04.
- **Définition :** delta call $N(d_1)$, put $N(d_1) - 1$ ; gamma $\dfrac{n(d_1)}{S\sigma\sqrt{T}}$ ; vega $S\,n(d_1)\sqrt{T}$ ; theta call $-\dfrac{S\,n(d_1)\,\sigma}{2\sqrt{T}} - rKe^{-rT}N(d_2)$, put $-\dfrac{S\,n(d_1)\,\sigma}{2\sqrt{T}} + rKe^{-rT}N(-d_2)$ ; rho call $KTe^{-rT}N(d_2)$, put $-KTe^{-rT}N(-d_2)$, avec $n$ la densité de la loi normale.
- **Unités affichées :** vega et rho pour +1 point (× 0,01) ; theta par jour calendaire (÷ 365). Une jambe vendue a les sensibilités opposées ; la position les additionne, fois le nombre d'actions.
- **Couverture en delta :** actions à acheter (positif) ou à vendre (négatif) pour un delta nul : $-\text{arrondi}(\Delta_{\text{position}})$.
- **Source :** Hull, ch. 19.
- **Exemple calculé à la main (Hull, ch. 19) :** $S = 49$, $K = 50$, $r = 5\,\%$, $\sigma = 20\,\%$, $T = 20/52$ : call **2,40** ; delta **0,522** ; gamma **0,066** ; vega 12,1, soit **0,121** par point ; theta $-4{,}31$ par an, soit **−0,0118** par jour ; rho 8,91, soit **0,0891** par point. Le delta est vérifié contre la pente du prix (différence finie) sur des marchés tirés au hasard.
- **Implémentation :** `black_scholes.py::option_greeks` ; position : `strategies.py::position_greeks` ; couverture : `option_lab_service.py`
- **Test :** `test_black_scholes.py`, `test_strategies.py`, `test_option_lab_integration.py`
- **Affichage :** carte « Jambes et sensibilités », phrase « Couverture en delta ».

### F-OPT-03 — Volatilité historique et taux continu donnés au modèle

- **Exigences :** FOR-04.
- **Définition :** rendements logarithmiques $x_t = \ln(P_t / P_{t-1})$ (`logReturn`) sur les 252 dernières séances ; $\sigma = s(x)\sqrt{252}$ avec $s$ l'écart-type sans biais ($n - 1$) ; au moins 60 rendements, sinon l'utilisateur saisit une volatilité. Taux : le taux directeur publié de la devise (taux annuel $r_a$) devient un taux continu $r = \ln(1 + r_a)$.
- **Hypothèses et limites :** la volatilité passée sert d'estimation de la volatilité à venir ; aucune volatilité implicite (pas de marché d'options dans le simulateur). Le taux directeur tient lieu de taux sans risque à toutes les échéances.
- **Source :** Hull, ch. 15 (estimation de la volatilité) ; taux directeurs : BRI et Banque centrale de Tunisie (cités à l'écran).
- **Exemple calculé à la main :** 60 rendements alternés ±1 % : $0{,}01\sqrt{60/59}\sqrt{252} =$ **16,01 %** ; KO alternant 100 et 101 sur 253 séances : $\ln(1{,}01)\sqrt{252/251}\sqrt{252} =$ **15,8271 %** ; taux annuel 4 % : $\ln(1{,}04) =$ **3,9221 %**.
- **Implémentation :** `options/market_inputs.py::historical_volatility`, `continuous_rate` ; données : `option_lab_service.py`
- **Test :** `test_market_inputs.py`, `test_option_lab_integration.py`
- **Affichage :** carte « Données du modèle » (séances, sources, badge « Synthétique »).

### F-OPT-04 — Gain ou perte d'une stratégie d'options, seuils et extrêmes

- **Exigences :** FOR-04.
- **Définition :** coût de mise en place $C = \sum_j s_j\,V_j$ (prime de Black-Scholes, ou cours pour l'action ; $s_j = +1$ achat, $-1$ vente) ; gain à l'échéance $G(S_T) = \sum_j s_j\,\text{valeur}_j(S_T) - C$ (une option vaut son paiement $\max(S_T - K, 0)$ ou $\max(K - S_T, 0)$, l'action vaut $S_T$) ; gain « aujourd'hui » : la même somme au prix de Black-Scholes avec la durée restante, nulle au cours du jour. Montants par action, fois le nombre d'actions.
- **Seuils et extrêmes :** $G$ est une droite entre deux prix d'exercice : chaque seuil de rentabilité est la racine exacte d'un segment ; les extrêmes sont atteints à un cours nul, à un prix d'exercice, ou sans limite si la pente au-delà du plus haut prix d'exercice (+1 par call ou action achetés, −1 par vendus) n'est pas nulle.
- **Stratégies :** achat d'un call, achat d'un put, call couvert (action + call vendu), put de protection (action + put acheté), straddle (call + put au même prix), spread haussier (call bas acheté, call haut vendu), spread baissier (put haut acheté, put bas vendu). Prix d'exercice en part du cours, arrondis au pas de cotation.
- **Source :** Hull, ch. 12.
- **Exemple calculé à la main (celui de F-EDU-20) :** cours 100 ; call 100 à 4, call 110 à 1,50, put 100 à 3,50, put 90 à 1, put 95 à 2. Call couvert : coût **98,50**, à 120 **+11,50**, à 90 **−8,50**, seuil **98,50**, gain maximal 11,50, perte maximale 98,50. Straddle : coût 7,50, seuils **92,50** et **107,50**, gain sans limite. Spread haussier : coût 2,50, seuil **102,50**, gain maximal 7,50. Spread baissier : seuil **97,50**, gain maximal 7,50, perte maximale 2,50. Put de protection : coût 102, à 80 **−7** (la perte maximale), seuil 102.
- **Implémentation :** `options/strategies.py` (`build_legs`, `pnl_at_expiry`, `pnl_today`, `breakevens`, `extremes`, `curve_prices`), `services/option_lab_service.py`
- **Test :** `test_strategies.py` (exemple à la main ; gain nul au cours du jour et seuils racines exactes pour chaque stratégie, avec hypothesis), `test_option_lab_integration.py`
- **Affichage :** chiffres clés, diagramme « Gain ou perte selon le cours de l'action » (121 cours régulièrement espacés : ±3 écarts-types d'ici l'échéance, au moins ±25 %, chaque prix d'exercice avec une marge de 10 %) et son tableau.

### F-OPT-05 — Capital garanti : obligation zéro-coupon et calls

- **Exigence :** EXT-145.
- **Définition :** nominal $N$, échéance $T$ (jours / 365), cours de départ $S_0$, taux continu $r$. L'émetteur achète une obligation zéro-coupon qui rend $N$ à l'échéance, pour $B = N e^{-rT}$ ; avec le reste, moins sa marge $m$, il achète des calls à la monnaie ($K = S_0$, prix $C$ par F-OPT-01) sur $N / S_0$ actions. Participation : $p = \dfrac{N - B - m}{(N / S_0)\,C}$. À l'échéance : $N + p\,N \max(S_T / S_0 - 1, 0)$ : le capital revient, une part de la hausse s'y ajoute.
- **Source :** J. Hull, *Options, Futures, and Other Derivatives*, ch. 17 (produits structurés) ; prix du call, ch. 15.
- **Exemple calculé à la main :** $S_0 = K = 100$, $r = 5$ %, volatilité 20 %, un an, $N = 1\,000$ : $B = 1\,000\,e^{-0{,}05} = $ **951,23** ; reste 48,77 ; call **10,4506** ; 10 calls coûteraient 104,51 ; participation **46,67 %**. À +20 % : 1 000 + 46,67 % × 200 = **1 093,34** ; à −40 % : **1 000**. Une marge de 10 abaisse la participation à 37,1 %.
- **Hypothèses et limites :** celles de Black-Scholes (F-OPT-01) ; aucun risque de défaut de l'émetteur (un vrai capital garanti ne l'est que si l'émetteur paie) ; aucun dividende.
- **Implémentation :** `market-engine app/domain/options/structured_products.py::capital_protected`, `services/structured_product_service.py` (cours, volatilité historique et taux directeur publiés, comme le laboratoire des options)
- **Test :** `test_capital_protected_by_hand`, `test_the_issuer_margin_reduces_the_participation`
- **Affichage :** Structuration → Produits structurés : la participation, la décomposition en quatre étapes, ce que le produit rend à −40, −20, 0, +20 et +40 %, et les données du modèle avec leurs sources.

### F-OPT-06 — Reverse convertible : prêt et put vendu

- **Exigence :** EXT-145.
- **Définition :** l'investisseur prête $N$ et vend un put à la monnaie sur $N / S_0$ actions (prix $P$). L'émetteur lui paie un coupon fait des intérêts et de la prime, moins sa marge : $c = (N + (N/S_0)\,P - m)\,e^{rT} - N$. À l'échéance : $N + c$ si $S_T \ge S_0$ ; sinon $(N / S_0)$ actions, valant $(N/S_0)\,S_T$, plus $c$.
- **Source :** J. Hull, ch. 17.
- **Exemple calculé à la main :** mêmes données que F-OPT-05 : put **5,5735** ; coupon $(1\,000 + 10 × 5{,}5735)\,e^{0{,}05} - 1\,000 = $ **109,86**. À +20 % : **1 109,86** ; à −20 % : 10 × 80 + 109,86 = **909,86** : le capital n'est pas protégé.
- **Hypothèses et limites :** celles de F-OPT-05 ; le coupon est payé dans tous les cas, la perte en capital vient du put.
- **Implémentation :** `structured_products.py::reverse_convertible`
- **Test :** `test_reverse_convertible_by_hand`, `test_a_reverse_convertible_loses_capital_when_the_share_falls_enough`

## Scénarios de marché (F-SCN)

Parties de scénarios de l'Académie (FOR-05, ADR-025). Cours fictifs, sur des actifs génériques à base 100 ; montants en dollars, au centime.

### F-SCN-01 — Cours d'un scénario

- **Exigences :** FOR-05.
- **Définition :** pour chaque actif et chaque phase de $n$ séances, de mouvement $M$ et de volatilité annualisée $\sigma$ : rendement logarithmique de la séance $i$ $= \ln(1 + M)/n + (\sigma/\sqrt{252})\,(e_i - \bar e)$, avec $e_i$ tirés d'une loi normale par la graine de la partie et $\bar e$ leur moyenne sur la phase. Le bruit est centré : la phase finit exactement sur son mouvement ; la volatilité ne dessine que le chemin. Ouverture d'une séance = clôture de la veille.
- **Hypothèses et limites :** des cours fictifs, pas une reproduction des épisodes réels dont les scénarios s'inspirent ; aucune corrélation entre actifs en dehors des mouvements des phases.
- **Exemple calculé à la main :** une phase de 5 séances à +10 % sans volatilité : $1{,}1^{1/5} = 1{,}019245$ par séance, soit **101,92** après la première séance et **110** après la cinquième ; puis −20 % en 5 séances : **88**.
- **Implémentation :** `market-engine/app/domain/scenarios/paths.py::generate_closes`
- **Test :** `tests/domain/scenarios/test_scenarios.py` (exemple ci-dessus ; avec bruit, la phase finit sur son mouvement pour toute graine, avec hypothesis ; deux graines, deux chemins)
- **Affichage :** graphique « Le cours de chaque actif ».

### F-SCN-02 — Partie de scénario

- **Exigences :** FOR-05.
- **Définition :** départ : la répartition achetée à 100, en unités entières, sans frais, le reste en liquidités. À la clôture de la séance $t$, des ordres au marché ; ils s'exécutent à l'ouverture de $t + 1$ (la clôture de $t$) par le modèle d'exécution unique, ventes d'abord, achats ensuite, ramenés aux liquidités ; ni vente à découvert ni crédit. Coûts d'une phase de facteur de liquidité $L$ : fourchette et coefficient d'impact multipliés par $L$, volume quotidien divisé par $L$, volatilité de la phase pour l'impact.
- **Exemple calculé à la main (sans frais) :** capital 10 000, 50 unités de A achetées à 100, 5 000 de liquidités ; vente des 50 A décidée à la clôture de la séance 5 (A à 110), exécutée à l'ouverture de la 6 à **110** : liquidités **10 500**. Un achat de 1 000 B à 100 avec 10 000 de liquidités (après la vente de A) : **100** B achetées, liquidités **0**.
- **Implémentation :** `scenarios/game.py` (`start_state`, `place_order`, `advance`, `phase_costs`) ; parties sous verrou : `services/scenario_service.py`
- **Test :** `test_scenarios.py`, `test_scenarios_integration.py` (une partie du krach de bout en bout ; rien de l'avenir n'est révélé)
- **Affichage :** « Votre portefeuille », « Vos ordres », « Vos exécutions ».

### F-SCN-03 — Débriefing

- **Exigences :** FOR-05, CLAUDE.md §10.
- **Définition :** investisseur passif : la répartition de départ, gardée ; rendement total $V_N/V_0 - 1$ et drawdown maximal (F-RSK-06) sur la valeur à chaque clôture, départ compris. Objectif tenu : rendement final $\ge$ seuil ; ou drawdown $\le$ seuil ; ou valeur finale strictement au-dessus de celle de l'investisseur passif.
- **Exemple calculé à la main (même partie) :** passif, 50 A + 5 000 : au plus haut **10 500**, à la fin $50 \times 88 + 5\,000 =$ **9 400** (**−6 %**), drawdown $1\,100/10\,500 =$ **10,476 %** ; actif, tout vendu à 110 : **10 500** jusqu'au bout (**+5 %**, drawdown nul). Objectif « finir sans perte » : tenu par l'actif, manqué par le passif ; « au plus 10 % depuis le plus haut » : manqué par le passif, tenu à 11 %.
- **Implémentation :** `scenarios/debrief.py::debrief_of`, `reference_values` ; textes : `scenarios/objective_text.py`
- **Test :** `test_scenarios.py`, `test_scenarios_integration.py`
- **Affichage :** « Débriefing ».

### F-SCN-04 — Les cours réels d'une crise rejouée

**Définition.** Cours rebasé d'un actif à la séance t = 100 × clôture(t) / clôture(0), arrondi au centime, où 0 est la première séance de la période. Les rendements ne changent pas ; seule l'échelle change.

**Exemple à la main.** Clôtures 200 puis 220 : 100 puis 110, soit +10 %. Clôtures 1 puis 0,90 : 100 puis 90, soit −10 %.

**Unité :** base 100. **Test :** `test_real_closes_keep_the_real_returns`.

### F-SCN-05 — Les chandeliers d'une partie

**Définition.** Crise réelle : chaque prix de la vraie bougie journalière (ouverture, plus haut, plus bas, clôture) est rebasé comme les clôtures, 100 × prix / clôture(0) (F-SCN-04) ; un jour où la place d'un actif était fermée, sa bougie est sa dernière clôture connue, sans plus haut ni plus bas inventés. Scénario généré : la bougie de la séance t s'ouvre sur la clôture de t − 1 (le prix auquel la partie exécute les ordres de la séance) et se ferme sur la clôture de t. Entre les deux, un pont brownien de 16 pas en échelle logarithmique : ln P(u) = ln O + u × (ln C − ln O) + B(u), avec B(0) = B(1) = 0 et un écart type par pas de σ / √252 / √16, où σ est la volatilité annuelle de l'actif dans la phase ; plus haut = max(chemin, O, C), plus bas = min(chemin, O, C), au centime. Le pont est tiré par la graine de la partie et le numéro de la séance : la même partie montre toujours les mêmes bougies, et les clôtures ne changent pas.

**Exemple à la main.** Crise réelle, première clôture 50, puis une bougie 51 / 53 / 49,5 / 52 : 102 / 106 / 99 / 104. Scénario sans volatilité où l'actif passe de 100 à 101,92 : la bougie va droit de 100 à 101,92 ; plus haut 101,92, plus bas 100.

**Unité :** base 100. **Tests :** `test_session_candles.py` (exemple, propriété sur des graines et des volatilités tirées au hasard), `test_scenarios_integration.py` (vraies bougies d'une crise rejouée).

## Arène (F-ARN)

Concours entre élèves (FOR-06, [ADR-026](decisions/ADR-026-arene.md)), calculés par core-api (`challenges`).

### F-ARN-01 — Score de l'Arène : score ajusté au risque d'un concours

- **Exigences :** FOR-06 (classement « ajusté au risque, pas seulement le rendement brut »).
- **Définition :** pour un portefeuille de concours de capital $C$ et de valeurs relevées $V_1, \dots, V_n$ dans l'ordre du temps (à l'inscription, chaque heure, puis la valeur du moment ou finale) : rendement $R = V_n / C - 1$ ; drawdown maximal $DD_{\max} = \max_t (P_t - V_t)/P_t$ avec $P_t = \max(C, V_1, \dots, V_t)$, positif ; **score $= R - \tfrac{1}{2}\,DD_{\max}$**. Classement : score décroissant, puis rendement décroissant, puis inscription la plus ancienne. Sans valeur relevée, $R = DD_{\max} = 0$.
- **Pourquoi ce score (ADR-026 D2) :** il existe toujours (le ratio de Sharpe n'existe pas pour un portefeuille resté en liquidités, d'écart-type nul) et ne s'inverse jamais (le ratio de Calmar classerait −5 % avec 10 % de drawdown devant −5 % avec 2 %).
- **Hypothèses et limites :** des relevés horaires, pas chaque cotation : une chute et une remontée dans la même heure échappent au drawdown. La valeur finale est relevée dans la minute qui suit la fin (passage planifié) : plus aucun ordre ne passe, mais le cours des positions encore ouvertes peut bouger dans cette minute. Le rendement et le drawdown sont des statistiques en `double` ; les valeurs, des montants exacts (`BigDecimal`).
- **Exemple calculé à la main :** capital 100 000 ; valeurs 110 000, 99 000, 104 500. $R = 104\,500 / 100\,000 - 1 = $ **+4,5 %** ; plus haut 110 000, plus bas ensuite 99 000 : $DD_{\max} = 11\,000 / 110\,000 = $ **10 %** ; score $= 0{,}045 - 0{,}5 \times 0{,}10 = $ **−0,005**, soit **−0,50 point**. Un portefeuille resté en liquidités (score 0) passe devant.
- **Implémentation :** `core-api/.../challenges/domain/Standing.java::of`, classement `Leaderboard.java::rank`
- **Test :** `StandingTest` (exemple ci-dessus ; baisse dès le départ comptée depuis le capital ; liquidités seules = 0 ; égalités), `CompetitionIntegrationTest` (un achat suivi d'une baisse de 20 % classe derrière celui resté en liquidités)
- **Affichage :** Arène, « Classement en direct » puis « Classement final » : score en points (« +5,00 pts »), rendement signé, drawdown, valeur ; bulle « Score ajusté au risque » du glossaire.

### F-ARN-02 — Meilleur score et score médian d'un concours (statistiques)

- **Exigences :** ADM-11 (statistiques des concours, ADR-026 D8).
- **Définition :** sur les scores finals F-ARN-01 $s_1 \le \dots \le s_n$ des inscrits classés d'un concours (comptes clients de la population choisie) : meilleur score $= s_n$ ; **médiane** $= s_{(n+1)/2}$ si $n$ est impair, $\tfrac{1}{2}(s_{n/2} + s_{n/2+1})$ s'il est pair (interpolation linéaire, `percentile_cont(0.5)` de PostgreSQL). Aucun score tant que le classement n'est pas figé.
- **Pourquoi la médiane :** un seul élève très en avance ou très en perte ne la déplace pas, contrairement à la moyenne ; elle dit où se situe l'élève du milieu.
- **Exemple calculé à la main :** deux inscrits, capital 10 000 USD. Le premier achète 50 actions à 100 USD avec 10 USD de commission : valeur $4\,990 + 50 \times 100 = 9\,990$, $R = -0{,}1\,\%$, $DD_{\max} = 10 / 10\,000 = 0{,}1\,\%$, score $-0{,}001 - 0{,}5 \times 0{,}001 = $ **−0,0015** ; le second reste en liquidités : score **0**. Meilleur score **0** ; médiane $(0 - 0{,}0015)/2 = $ **−0,00075**, soit **−0,08 point** à l'écran (deux décimales).
- **Implémentation :** `core-api/.../admin/infrastructure/JdbcArenaReadings.java` (`max`, `percentile_cont(0.5)`)
- **Test :** `ArenaStatisticsIntegrationTest` (exemple ci-dessus, sur une vraie base), `ArenaStatisticsPanel.test.tsx` (affichage)
- **Affichage :** Administration › Statistiques › Arène, colonnes « Meilleur score » et « Score médian » ; « figé à la fin » avant le classement final, « — » sans inscrit ou pour un concours archivé avant.


### F-ARN-03 — Sharpe quotidien d'un participant

- **Exigence :** EXT-155.
- **Définition :** sur le dernier relevé de chaque jour (UTC) du portefeuille de concours, les rendements quotidiens simples $r_t = V_t / V_{t-1} - 1$ ; $\text{Sharpe} = \dfrac{\bar r}{s_r} \sqrt{252}$, $s_r$ l'écart-type de l'échantillon ($n - 1$), sans taux sans risque (un concours dure quelques jours ou semaines : l'écart serait plus petit que l'arrondi). Moins de cinq rendements, ou aucune variation : pas de ratio (« — » à l'écran).
- **Exemple calculé à la main :** 100 ; 101 ; 99,99 ; 101,9898 ; 101,9898 ; 103,009698 → rendements +1 %, −1 %, +2 %, 0 %, +1 % ; moyenne 0,6 %, écart-type 1,1402 % ; Sharpe $= 0{,}006 / 0{,}011402 \times \sqrt{252} = $ **8,354**.
- **Implémentation :** `core-api challenges/domain/DailySharpe.java`, `JdbcCompetitionSnapshots.dailyValuesOf`, `CompetitionService.leaderboard`
- **Test :** `DailySharpeTest`

## IA (F-AI)

*Phase 7 (ADR-028). Les rendements des modèles sont **logarithmiques** (`logReturn`) ; l'écran les convertit en rendements simples. Les calculs statistiques et d'apprentissage sont en `float64` (CLAUDE.md §9) ; seul le prix attendu est rendu en `Decimal`. À venir dans cette phase : Markowitz, parité de risque, récompense ajustée au risque de l'agent, z-score d'anomalie, agrégation du sentiment.*

### F-AI-01 — Cible et variables de la prédiction de tendance

- **Exigences :** IA-PRD-01 (ADR-028 D4).
- **Cible :** $y_t = \ln(P_{t+5} / P_t)$, le rendement logarithmique des 5 séances qui suivent la clôture $P_t$ ; inconnue pour les 5 dernières séances de la série.
- **Variables du jour $t$**, calculées sur les seules séances $0 \dots t$ (jamais l'avenir) : rendements logarithmiques $\ln(P_t / P_{t-k})$ pour $k = 1, 5, 20$ ; volatilité $\sigma_{20}$, écart type (ddof = 1) des 20 derniers rendements quotidiens logarithmiques ; RSI simplifié sur 14 séances, $100 - 100 / (1 + G/L)$ avec $G$ et $L$ les moyennes arithmétiques des hausses et des baisses (100 sans baisse) ; écarts aux moyennes mobiles $P_t / \overline{P}_{20} - 1$ et $P_t / \overline{P}_{50} - 1$ ; volume relatif $V_t / \overline{V}_{20}$ (1 sans volume publié, ex. devises).
- **Exemple calculé à la main :** clôtures $100 \times 1{,}01^t$. Au jour 60 : $\ln(P_{60}/P_{59}) = \ln 1{,}01 = 0{,}00995$, rendement 5 séances $5 \ln 1{,}01 = 0{,}04975$, volatilité **0** (rendements tous égaux), RSI **100** (aucune baisse), volume relatif **1** (volumes constants) ; moyenne des 20 dernières clôtures $100 \times 1{,}01^{41} (1{,}01^{20} - 1)/(20 \times 0{,}01)$.
- **Implémentation :** `ai-service/app/domain/trend_features.py`
- **Tests :** `test_trend_features.py` (exemple ci-dessus ; cibles des 5 séances ; propriété « changer une clôture future ne change aucune variable du jour », hypothesis)
- **Affichage :** fiche actif › Tendance prévue par l'IA, tableau de l'explication (valeur de chaque variable ce jour-là, en %, indice ou multiple).

### F-AI-02 — Validation walk-forward avec purge de l'horizon

- **Exigences :** IA-PRD-01, CLAUDE.md §10 (séries temporelles : jamais de mélange aléatoire).
- **Définition :** les lignes étiquetées $0 \dots n-1$ sont découpées en blocs de test de `step` = 63 séances. Le premier bloc commence à la ligne $m + h$ ($m$ = 252 séances d'entraînement initial, $h$ = 5). Pour un bloc qui commence à la ligne $s$, le modèle est réentraîné sur les lignes $0 \dots s - h$ seulement : la ligne $i$ a besoin de la clôture $i + h$, connue au jour $s$ si et seulement si $i \le s - h$ (**purge**).
- **Exemple calculé à la main :** 40 lignes, $m = 20$, pas 7, $h = 5$ : blocs (entraînement jusqu'à la ligne 20, test 25-31), (jusqu'à 27, test 32-38), (jusqu'à 34, test 39) ; pour chaque bloc, dernière ligne d'entraînement $+ 5 \le$ début du test.
- **Implémentation :** `ai-service/app/domain/walk_forward.py`, `app/ml/trend_evaluation.py`
- **Test :** `test_walk_forward_and_metrics.py::test_each_block_trains_only_on_targets_known_before_it`
- **Affichage :** « Comparaison des modèles en validation walk-forward » (période de test), écran Modèles IA.

### F-AI-03 — Intervalle de prédiction et mesures hors échantillon

- **Exigences :** IA-PRD-01 (intervalle d'incertitude), CLAUDE.md §10 (référence d'abord).
- **Intervalle à 80 % :** sur les erreurs passées $e = y - \hat{y}$ (réel moins prédit), bornes $[\hat{y} + q_{0,10}(e) ; \hat{y} + q_{0,90}(e)]$, quantiles empiriques (interpolation linéaire, `numpy.quantile`) : aucune loi supposée. Pendant la validation, l'intervalle d'une prédiction ne vient que des erreurs des blocs **précédents** (30 erreurs au moins) ; l'intervalle affiché vient de toutes les erreurs hors échantillon.
- **Mesures**, sur les mêmes lignes pour tous les modèles : erreur absolue moyenne $\frac{1}{N}\sum |y - \hat{y}|$ ; taux de bonne direction, part des $\operatorname{sign}(\hat{y}) = \operatorname{sign}(y)$ parmi les $y \ne 0$ ; couverture, part des $y$ tombés dans leur intervalle.
- **Exemple calculé à la main :** réels $(0{,}02 ; -0{,}01 ; 0 ; 0{,}03)$, prédictions $0{,}01$ partout. Erreurs $(+0{,}01 ; -0{,}02 ; -0{,}01 ; +0{,}02)$ ; intervalle à 50 % (25e et 75e centiles) : $[-0{,}0125 ; +0{,}0125]$. Erreur absolue moyenne $(0{,}01 + 0{,}02 + 0{,}01 + 0{,}02)/4 = $ **0,015** ; directions : 3 mouvements non nuls, 2 bons : **2/3** ; avec la fourchette $\hat{y} \pm 0{,}015$ : 0,02 et 0 dedans, −0,01 et 0,03 dehors : couverture **50 %**.
- **Implémentation :** `ai-service/app/domain/forecast_metrics.py`
- **Test :** `test_walk_forward_and_metrics.py::test_interval_and_scores_by_hand`
- **Affichage (AUD-18, EXT-240) :** l'intervalle porte sa **couverture mesurée** hors échantillon, puis le niveau visé : « Intervalle mesuré à 69 % (80 % visés) » ; le niveau de confiance dit la mesure d'abord, jamais « devrait tomber 80 % des fois ». Raison : les erreurs des blocs passés sous-estiment celles d'un marché plus agité (KO, modèle v116 : 0,686 sur 885 prédictions, les cinq modèles entre 0,686 et 0,719). Une calibration adaptative demanderait un nouvel entraînement de chaque modèle : non faite, écrite comme limite. Tableau de comparaison des modèles inchangé.

### F-AI-04 — Modèles comparés, modèle retenu et prévision affichée

- **Exigences :** IA-PRD-01 (au moins 3 modèles dont une référence), ADR-028 D4.
- **Référence naïve :** $\hat{y} = \bar{y}$, moyenne des cibles d'entraînement (la tendance moyenne passée).
- **ARIMA(1,0,0)** sur les rendements quotidiens $r$ (statsmodels) : $\hat{r}_{t+k} = \mu + \varphi^k (r_t - \mu)$, d'où la prévision des 5 séances $\hat{y}_t = 5\mu + (r_t - \mu)\sum_{k=1}^{5}\varphi^k$.
- **XGBoost** (150 arbres de profondeur 3) et **LSTM** (une couche de 16 unités, séquences de 20 séances, 20 époques), graine commune (ADR-028 D7).
- **Modèle retenu :** le modèle **appris** (ARIMA, XGBoost ou LSTM) à la plus petite erreur absolue moyenne F-AI-03 ; la référence n'est jamais la prévision affichée (sans variable, elle ne s'explique pas), elle est affichée à côté avec la mention « fait mieux / ne fait pas mieux que la référence ».
- **Affichage :** variation prévue $e^{\hat{y}} - 1$ (rendement simple), bornes $e^{\hat{y} + q} - 1$, prix attendu $P_t e^{\hat{y}}$ ; sens « hausse » si la variation dépasse +0,05 %, « baisse » sous −0,05 %, sinon « pas de sens net ».
- **Exemple calculé à la main :** $\mu = 0{,}0004$, $\varphi = 0{,}1$, $r_t = 0{,}0104$ : $\sum \varphi^k = 0{,}11111$, $\hat{y} = 0{,}002 + 0{,}01 \times 0{,}11111 = 0{,}0031111$ ; variation affichée $e^{0{,}0031111} - 1 = $ **+0,31 %** ; avec $P_t = 70{,}85$ USD, prix attendu **71,07 USD**.
- **Implémentation :** `ai-service/app/ml/trend_models.py`, `app/ml/trend_evaluation.py` (`chosen`), `app/schemas/trend.py` (`direction_of`, conversion)
- **Tests :** `test_hand_examples.py` (exemple ci-dessus), `test_trend_models.py` (référence = moyenne ; forme fermée de l'ARIMA = prévision de statsmodels ; même graine → mêmes prédictions ; modèle retenu = meilleur modèle appris), `test_trend_schemas.py` (seuil du sens), `test_trend_integration.py` (prix attendu = clôture × (1 + variation))

### F-AI-05 — Explication locale (SHAP, LIME) et importance globale

- **Exigences :** XAI-INT-01 à 04, XAI-VIS-01 à 05 (ADR-028 D6).
- **Contributions SHAP :** $\hat{y} = \phi_0 + \sum_j \phi_j$ (propriété d'efficacité) : $\phi_0$ est la sortie moyenne du modèle (valeur de base), $\phi_j$ la part signée de la variable $j$. XGBoost : `TreeExplainer` (exact) ; LSTM : `KernelExplainer` sur un fond fixe de 25 lignes, 150 tirages, en ne faisant varier que les variables du dernier jour ; ARIMA : forme fermée, $\phi_{r_1} = (r_t - \mu)\sum_{k=1}^{5}\varphi^k$, $\phi_0 = 5\mu$.
- **LIME** (complément, pour les trois modèles appris ; l'ARIMA lui est présenté comme une fonction de ses variables, où seul `rendement_1j` compte) : modèle linéaire local ajusté sur 400 voisins de la prédiction ; l'écran dit si sa variable principale est celle de SHAP.
- **Importance globale :** $I_j = \frac{1}{25}\sum |\phi_j|$ sur 25 lignes d'entraînement tirées avec la graine.
- **Phrase :** les deux plus fortes contributions (en valeur absolue, au-delà de 0,01 point), avec leur sens (« tire la prévision vers le haut / le bas »).
- **Exemple calculé à la main :** ARIMA ci-dessus : $\phi_0 = 5 \times 0{,}0004 = 0{,}002$, $\phi_{r_1} = 0{,}01 \times 0{,}11111 = 0{,}0011111$, autres $\phi_j = 0$ ; $0{,}002 + 0{,}0011111 = 0{,}0031111 = \hat{y}$. Phrase : « Le rendement de la dernière séance tire la prévision vers le haut. »
- **Implémentation :** `ai-service/app/ml/trend_explanations.py`, `app/domain/explanation_text.py` ; composant `ExplainCard`
- **Tests :** `test_hand_examples.py` (exemple ci-dessus), `test_trend_models.py::test_contributions_add_up_to_the_prediction` (pour chaque modèle), `test_global_importance_is_positive_and_named`, `test_the_sentence_names_the_two_strongest_pushes`, `ExplainCard.test.tsx`
- **Affichage :** ExplainCard : « Cette prédiction » (barres divergentes et tableau des contributions, en points de %) / « Le modèle en général » (importance moyenne).


### F-AI-06 — Régime de marché

- **Exigences :** IA-PRD-03 (ADR-028 D8).
- **Définition :** deux questions posées chaque jour $t$, avec les seules séances déjà connues. **Tendance :** $g_t = P_t / \bar{P}_{50} - 1$, l'écart de la clôture à sa moyenne des 50 séances. **Agitation :** $r_t = \sigma_{20,t} / \mathrm{m\acute{e}diane}(\sigma_{20})$ sur les 252 dernières valeurs, $\sigma_{20}$ étant l'écart type (ddof 1) des 20 derniers rendements logarithmiques.
- **Régimes :** $g_t \ge 0$ : hausse, sinon baisse ; $r_t \ge 1{,}25$ : agitée, sinon calme.
- **Unité :** $g_t$ en fraction, $r_t$ sans unité.
- **Source :** règle de l'équipe, volontairement lisible ; moyenne mobile et volatilité réalisée sont classiques (Hull, *Options, Futures, and Other Derivatives*).
- **Exemple calculé à la main :** rendements alternés $\pm 1\,\%$ avec une dérive positive : les rendements restent dans la même plage, donc $r_t \approx 1$, et $g_t > 0$ : **hausse calme**.
- **Implémentation :** `ai-service/app/domain/market_signals.py`
- **Tests :** `test_market_signals.py` (exemples ; propriété « changer l'avenir ne change aucun régime passé », hypothesis)
- **Affichage :** fiche actif › Régime de marché et séances inhabituelles.

### F-AI-07 — Z-score d'un rendement

- **Exigences :** IA-PRD-03 (ADR-028 D8).
- **Formule :** $z_t = (r_t - \bar{r}) / s$, où $\bar{r}$ et $s$ (ddof 1) portent sur les 60 rendements **précédents** : le jour testé n'entre pas dans sa fenêtre, un choc ne cache donc pas son propre écart. Séance signalée si $|z_t| \ge 3$.
- **Unité :** nombre d'écarts types, signé.
- **Exemple calculé à la main :** 60 rendements alternant $+1\,\%$ et $-1\,\%$ : moyenne 0, $s = \sqrt{60 \times 0{,}0001 / 59} = 1{,}00844\,\%$. Un rendement de $+5\,\%$ donne $z = 5 / 1{,}00844 =$ **4,958**.
- **Implémentation :** `ai-service/app/domain/market_signals.py`
- **Tests :** `test_market_signals.py` (exemple ci-dessus ; le jour testé hors de sa fenêtre ; absence de fuite)
- **Affichage :** fiche actif, colonne Z-score ; repères du graphique en bougies d'un jour.

### F-AI-08 — Anomalies par Isolation Forest

- **Exigences :** IA-PRD-03, XAI-INT (ADR-028 D8).
- **Méthode :** 100 arbres, part attendue d'anomalies 1 %, graine 42. La forêt apprend sur les seules séances passées (252 au moins), est réentraînée chaque trimestre (63 séances), puis juge les séances du trimestre. Variables : celles de F-AI-01.
- **Sortie :** écart à la frontière apprise (`-decision_function`), positif pour une anomalie ; explication SHAP (TreeExplainer) : valeur de base + somme des contributions = profondeur moyenne d'isolement. Une contribution négative raccourcit le chemin, donc pousse vers l'anomalie.
- **Référence :** le z-score (F-AI-07), jugé sur les mêmes séances ; la carte affiche les deux décomptes et leur partie commune.
- **Source :** Liu, Ting, Zhou, *Isolation Forest*, ICDM 2008.
- **Exemple :** une série calme de 600 séances, avec un choc de −20 % et un volume multiplié par 4 à la séance 500 : la forêt signale cette séance, et une variable de rendement ou de volume y pèse le plus.
- **Implémentation :** `ai-service/app/ml/anomaly_detection.py`, `ai-service/app/services/market_signal_service.py`
- **Tests :** `test_anomaly_detection.py` (détection, somme SHAP, même graine mêmes résultats, changer l'avenir ne change aucune anomalie passée)
- **Affichage :** fiche actif › Pourquoi la séance du… (carte d'explication) ; repères du graphique.


### F-AI-09 — Cibles du score des actifs

- **Exigences :** IA-PRD-04 (ADR-028 D9).
- **Variables :** celles de F-AI-01, sur chaque instrument d'un panier de 23 actions, devises et matières premières.
- **Cibles du jour $t$ :** rendement logarithmique $\ln(P_{t+20} / P_t)$ ; volatilité annualisée $\sigma_{20}^{+} \sqrt{252}$, $\sigma_{20}^{+}$ étant l'écart type (ddof 1) des 20 rendements logarithmiques qui suivent $t$. Inconnues pour les 20 dernières séances.
- **Unité :** fractions (0,18 = 18 % par an).
- **Exemple calculé à la main :** 20 rendements alternant $+1\,\%$ et $-1\,\%$ : $\sigma = \sqrt{20 \times 0{,}0001 / 19} = 1{,}02598\,\%$, soit $1{,}02598\,\% \times \sqrt{252} =$ **16,287 % par an**.
- **Implémentation :** `ai-service/app/domain/asset_scores.py`
- **Tests :** `test_asset_scores.py` (exemple ci-dessus ; dernières séances sans cible ; une cible ne touche pas les variables antérieures)

### F-AI-10 — Notes de risque et de performance attendue

- **Exigences :** IA-PRD-04, XAI-INT, ADM-07 (ADR-028 D9).
- **Modèles :** deux XGBoost communs à tout le panier, un par cible. **Références naïves :** la volatilité d'aujourd'hui dure ; le rendement à venir vaut zéro.
- **Validation :** elle avance dans le temps pour tout le panier : deux ans de séances communes, réentraînement chaque trimestre, purge de 30 jours communs. Une cible à 20 séances est ainsi toujours connue avant d'apprendre, même quand les places n'ont pas les mêmes jours fériés.
- **Note :** $\mathrm{note}(x) = $ le rang centile de la prédiction $x$ parmi les prédictions hors échantillon du panier, de 0 à 100. Note de risque haute : forte volatilité attendue, ni bonne ni mauvaise en soi.
- **Intervalle du rendement :** 10e et 90e centiles des erreurs hors échantillon (F-AI-03).
- **Explication :** SHAP (TreeExplainer) : valeur de base + somme des contributions = prédiction.
- **Résultat du 05/11/2026 (Yahoo Finance, 23 instruments, 2024 à 2026) :** risque 7,6 points d'erreur contre 8,5 pour la référence ; rendement 5,56 % contre 5,50 %, le modèle **ne bat pas** sa référence, et l'écran le dit. Bon sens sur 53,6 % des prédictions.
- **Source :** XGBoost, Chen et Guestrin, 2016 ; SHAP, Lundberg et Lee, 2017.
- **Exemple calculé à la main :** 1 001 prédictions de 0 à 1 000 : une valeur de 500 se lit **50**, une valeur sous le minimum **0**, au-dessus du maximum **100**.
- **Implémentation :** `ai-service/app/ml/asset_score_models.py`, `ai-service/app/services/asset_score_service.py`
- **Tests :** `test_asset_score_models.py` (note, somme SHAP, même graine mêmes mesures, changer l'avenir ne change aucune prédiction antérieure), `test_asset_score_integration.py`
- **Affichage :** fiche actif › Risque et performance attendue ; Modèles d'IA › Score des actifs ; Mes analyses.

### F-AI-11 — Sentiment d'un titre, d'un actif, d'un jour

- **Exigences :** IA-SNT-01, ADM-07 (ADR-028 D5, D10).
- **Score d'un titre :** $s = P(\text{positif}) - P(\text{négatif})$, sans unité, de -1 à +1. Le ton est la classe la plus probable.
- **Score d'un actif un jour :** la moyenne simple des scores de ses titres de ce jour : $S_{a,j} = \frac{1}{n}\sum_{i=1}^{n} s_i$.
- **Moyenne glissante d'un jour :** $\bar S_j = \dfrac{\sum_{k=j-6}^{j} n_k S_k}{\sum_{k=j-6}^{j} n_k}$, sur 7 jours de calendrier, où $n_k$ est le nombre de titres du jour $k$ : un jour à un seul titre pèse peu. **Limite :** une moyenne glissante retarde les retournements de quelques jours.
- **Modèles :** FinBERT en anglais ; TF-IDF sur mots et paires de mots, puis régression logistique, en français. **Référence :** la classe majoritaire, langue par langue.
- **Validation :** français en validation croisée à 5 plis ; anglais sur 500 phrases du jeu qui a servi à apprendre FinBERT, donc une mesure **optimiste**, dite comme telle à l'écran.
- **Source :** Araci, *FinBERT*, 2020 ; Malo et al., *Good debt or bad debt*, JASIST, 2013.
- **Exemple calculé à la main :** un titre positif à 0,80, neutre à 0,15, négatif à 0,05 a un score de **+0,75**. Avec un second titre de score -0,25, le score du jour vaut **(0,75 - 0,25) / 2 = +0,25**. Moyenne glissante : le 2 du mois score -1 sur 3 titres, le 8 score +0,5 sur 2 titres ; le 8, elle vaut **(-3 + 1) / 5 = -0,4**.
- **Implémentation :** `ai-service/app/domain/sentiment.py`, `ai-service/app/ml/sentiment_models.py`
- **Tests :** `test_sentiment.py`, `test_sentiment_models.py`, `test_sentiment_integration.py`
- **Affichage :** fiche actif › Ce que disent les actualités ; Marchés › Actualités › Sentiment du marché ; Modèles d'IA › Sentiment des actualités.

### F-AI-12 — Thème en hausse

- **Exigences :** IA-SNT-02 (ADR-028 D10).
- **Multiplicateur d'un mot :** $\text{lift} = \dfrac{(c + 1) / R}{(b + 1) / P}$, où $c$ est le nombre de titres récents qui le contiennent, $b$ celui des titres d'avant, $R$ et $P$ le nombre total de titres de chaque période. Le $+1$ évite une division par zéro quand le mot est nouveau.
- **Périodes :** 7 derniers jours contre les 28 d'avant. **Seuil :** au moins 3 titres récents ; deux titres ne font pas une tendance.
- **Ton du thème :** moyenne des scores (F-AI-11) des titres récents qui contiennent le mot.
- **Source :** rapport de fréquences lissé, méthode classique de l'analyse de texte.
- **Exemple calculé à la main :** 11 titres sur 100 cette semaine, 4 sur 400 avant : $(12/100)/(5/400) = 0{,}12 / 0{,}0125 =$ **×9,6**.
- **Implémentation :** `ai-service/app/domain/sentiment.py` (`rising_themes`)
- **Tests :** `test_sentiment.py`
- **Affichage :** Marchés › Actualités › Thèmes en hausse.

### F-AI-13 — Le sentiment comme variable, avec ou sans

- **Exigences :** IA-SNT-03, IA-PRD-01 (ADR-028 D11).
- **Sentiment connu avant la séance $d$ :** $V_d = \dfrac{\sum_{k=d-7}^{d-1} n_k S_k}{\sum_{k=d-7}^{d-1} n_k}$, où $S_k$ est le score du jour (F-AI-11) et $n_k$ son nombre de titres. Le jour $d$ est exclu pour ne pas lire l'avenir. Sans titre, $V_d = 0$.
- **Deux variables :** `sentiment_actif_7j` (ses titres, dès un titre) et `sentiment_marche_7j` (tous les titres, dès 5 titres sur la semaine).
- **Comparaison :** erreur absolue moyenne et bonne direction (F-AI-02) de XGBoost sans et avec ces variables, sur les mêmes séances testées qui avaient des titres.
- **Conclusion :** seulement avec au moins 30 séances testées et 60 séances apprises au dernier réentraînement.
- **Exemple calculé à la main :** séance du 9 ; le 2 score +1 sur 1 titre, le 8 score -0,5 sur 3 titres, le 1er et le 9 sont hors fenêtre : $V = (1 - 1{,}5) / 4 =$ **-0,125**.
- **Implémentation :** `ai-service/app/domain/sentiment.py` (`sentiment_before`), `ai-service/app/domain/trend_features.py` (`with_sentiment`), `ai-service/app/ml/trend_evaluation.py` (`compare_sentiment`)
- **Tests :** `test_sentiment.py`, `test_trend_features.py`, `test_trend_models.py` (sans titre, mêmes prédictions ; un sentiment utile gagne ; SHAP le nomme), `test_trend_integration.py`
- **Affichage :** comparaison des modèles, sur la fiche actif et dans Modèles d'IA.

### F-AI-14 — Parité de risque

- **Exigences :** IA-PRD-02 (ADR-028 D12).
- **Part du risque :** $c_i = \dfrac{w_i (\Sigma w)_i}{w^\top \Sigma w}$, où $w$ sont les parts du capital et $\Sigma$ la covariance annuelle. La somme des $c_i$ vaut 1.
- **Parité de risque :** les parts telles que tous les $c_i$ valent $1/n$, trouvées par descente cyclique sur les coordonnées (Griveau-Billion et al., 2013).
- **Covariance :** Ledoit-Wolf sur 252 rendements logarithmiques quotidiens, multipliée par 252 (`TRADING_DAYS_PER_YEAR`).
- **Source :** Maillard, Roncalli et Teïletche, 2010 ; Ledoit et Wolf, 2004.
- **Exemple calculé à la main :** deux lignes sans lien, à 10 % et 20 % de volatilité : parts $\propto 1/\sigma$, soit **2/3 et 1/3**. À parts égales, elles portent **20 % et 80 %** du risque (0,0025 et 0,01 sur 0,0125).
- **Implémentation :** `ai-service/app/domain/portfolio_optimisation.py`, `ai-service/app/ml/portfolio_models.py`
- **Tests :** `test_portfolio_optimisation.py`, `test_portfolio_recommendation_integration.py`
- **Affichage :** portefeuille › Recommandations.

### F-AI-15 — Markowitz, rendements du modèle

- **Exigences :** IA-PRD-02 (ADR-028 D12).
- **Problème :** $\max_w \; \mu^\top w - \dfrac{\lambda}{2} w^\top \Sigma w$, avec $\sum w_i = 1$ et $0 \le w_i \le p$. $\lambda = 4$ ; $p = \max(40\,\%, 2/n)$, plafonné à 1.
- **Rendements attendus :** $\mu_i = r_i \times 252 / 20$, où $r_i$ est le rendement logarithmique attendu à 20 séances par le score des actifs (F-AI-10).
- **Résolution :** SLSQP (SciPy).
- **Source :** Markowitz, *Portfolio Selection*, 1952.
- **Exemple calculé à la main :** $\mu = (5\,\%, 10\,\%)$, $\sigma = (10\,\%, 20\,\%)$, sans lien ni plafond : $w_1 = \dfrac{(0{,}05 - 0{,}10)/4 + 0{,}04}{0{,}05} =$ **55 %**, $w_2 =$ **45 %**.
- **Implémentation :** `ai-service/app/domain/portfolio_optimisation.py`
- **Tests :** `test_portfolio_optimisation.py`
- **Affichage :** portefeuille › Recommandations.

### F-AI-16 — Test d'une répartition sur le passé

- **Exigences :** IA-PRD-02, CLAUDE.md §10 (ADR-028 D12).
- **Méthode :** sur les séances qui suivent la première année, chaque mois (21 séances), la méthode ne lit que les séances d'avant et fixe ses parts pour le mois suivant.
- **Mesures :** rendement simple cumulé $\prod (1 + r_t) - 1$ ; volatilité annualisée $\sigma_{jour} \sqrt{252}$ ; plus forte baisse $\max_t (1 - V_t / \max_{s \le t} V_s)$, un nombre positif = une perte.
- **Exemple calculé à la main :** rendements +10 %, -50 %, +100 % : la richesse passe par 1,1, 0,55, 1,1 ; rendement cumulé **+10 %**, plus forte baisse **50 %**.
- **Implémentation :** `ai-service/app/domain/portfolio_optimisation.py` (`backtest`, `backtest_scores`)
- **Tests :** `test_portfolio_optimisation.py` (un changement futur ne touche aucune décision passée)
- **Affichage :** portefeuille › Recommandations.

### F-AI-17 — Récompense de l'agent de trading

- **Exigences :** IA-AGT-01 (récompense ajustée au risque), ADR-028 D13.
- **Formule :** à chaque séance, $r = \ln\dfrac{V_1}{V_0} - \lambda \cdot \max(0,\ D_1 - D_{max})$, où $V$ est la valeur du portefeuille après coûts, $D = 1 - V / \text{plus haut}$ la baisse depuis le plus haut, $D_{max}$ la pire baisse de l'épisode jusqu'ici, et $\lambda = 1$.
- **Sens :** sur un épisode, les récompenses s'additionnent en $\ln\dfrac{V_{fin}}{V_{début}} - \lambda \cdot \text{baisse maximale}$ : l'agent cherche le rendement total, moins un point par point de baisse maximale. Une baisse déjà payée ne se paie pas deux fois.
- **Pourquoi pas une pénalité sur chaque jour de baisse :** pour une action à 1,2 % de volatilité quotidienne, un jour de baisse perd en moyenne 0,96 %, une séance sur deux, soit 0,48 % par séance. Avec $\lambda = 0,5$, cela coûte 0,24 % par séance, contre 0,05 % de rendement moyen : ne jamais investir devient la meilleure réponse. C'est ce qu'a appris PPO à 40 000 pas (0 opération) : la raison est arithmétique, et la récompense a été corrigée sans regarder l'année de test.
- **Coût :** un changement de position paie `execution_cost_ratio`, calculé par le modèle d'exécution unique (`libs/execution-model`) sur un ordre de référence de 100 000.
- **Exemple calculé à la main :** valeurs 1 ; 1,2 ; 0,9 ; 1,1. Baisse maximale : $1 - 0,9 / 1,2 = 25\,\%$. Somme des récompenses : $\ln 1,1 - 0,25 = 0,09531 - 0,25 = $ **-0,15469**. Séance par séance : $\ln 1,2 = 0,18232$ ; $\ln 0,75 - 0,25 = -0,53768$ ; $\ln(1,1 / 0,9) = 0,20067$ ; même total.
- **Implémentation :** `ai-service/app/domain/trading_agent.py` (`step_reward`, `drawdown_of`), `ai-service/app/ml/trading_environment.py`
- **Tests :** `test_trading_agent.py` (`TestReward`), `test_trading_environment.py` (une baisse déjà payée ne se repaie pas)
- **Affichage :** Agent IA › Méthode et sources.

### F-AI-18 — Mesures de performance de l'agent et de ses références

- **Exigences :** IA-AGT-04, ADR-028 D13.
- **Mesures :** sur les valeurs quotidiennes parties de 1, après coûts : rendement total $V_{fin} / V_{début} - 1$ ; volatilité annualisée $\sigma_{jour} \sqrt{252}$, sur les rendements logarithmiques ; Sharpe $\bar{r} / \sigma_{jour} \times \sqrt{252}$, **sans taux sans risque** ; baisse maximale $\max(1 - V_t / \text{plus haut}_t)$, nombre positif ; allers et retours : chaque changement de position ; part des séances investies.
- **Mêmes règles pour tous :** l'agent, l'achat conservé et le croisement de moyennes (20 et 50 séances) passent par `value_curve`, avec les mêmes coûts et sur les mêmes séances.
- **Exemple calculé à la main :** valeurs 1 ; 1,1 ; 0,99 ; 1,2, investi sur les trois premières séances : rendement total **+20 %** ; baisse maximale $(1,10 - 0,99) / 1,10 =$ **10 %** ; **2** allers et retours ; part investie **75 %**.
- **Implémentation :** `ai-service/app/domain/trading_agent.py` (`performance_of`, `value_curve`, `buy_and_hold_positions`, `crossover_positions`)
- **Tests :** `test_trading_agent.py` (`TestPerformance`)
- **Affichage :** Agent IA › L'agent face à ses références.

### F-AI-19 — Confiance et explication d'une décision de l'agent

- **Exigences :** IA-AGT-04, XAI-INT-01 à 04, ADR-028 D13 et D15.
- **Confiance :** avec PPO, la probabilité que la politique donne à l'action. Avec DQN, $\text{softmax}(Q / 0,01)$ : les valeurs $Q$ se comptent en rendements quotidiens, et 1 point d'écart entre deux actions se lit déjà nettement. Ce n'est pas une probabilité de gagner.
- **Explication :** SHAP (KernelExplainer) sur la confiance $c$ dans l'action retenue, la position du jour restant fixée, face à 25 séances d'entraînement. $c = \text{base} + \sum_i e_i$ : la confiance moyenne sur ce fond, plus l'effet de chaque variable. Un effet positif poussait à cette action.
- **Contrôle :** LIME, sur les changements de position et la dernière séance.
- **Importance :** $|e_i|$ moyen sur toutes les décisions de l'année de test.
- **Exemple calculé à la main :** base 14,5 %, effets +32,9, +20,2, +6,0, +2,9, -2,0, +1,8, +1,0, +0,6 et 0,0 points : $14,5 + 63,0 = $ **77,5 %**, la confiance de la décision à l'arrondi près (relevé réel du 30/10/2026 sur KO).
- **Implémentation :** `ai-service/app/ml/trading_agent.py` (`action_probabilities`, `DecisionExplainer`, `read_decisions`)
- **Tests :** `test_trading_agent_model.py` (les contributions s'additionnent jusqu'à la confiance, LIME sur les changements de position)
- **Affichage :** Agent IA › Le journal de ses décisions.

### F-AI-20 — D'où vient le changement de risque d'une proposition

- **Exigences :** IA-PRD-02, XAI-INT-03, ADR-028 D15.
- **Formule :** avec $RC_i = w_i (\Sigma w)_i / \sigma(w)$ la contribution d'une ligne à la volatilité (décomposition d'Euler), $\Delta_i = RC_i(\text{proposition}) - RC_i(\text{actuelle})$. La somme des $\Delta_i$ vaut exactement $\sigma(\text{proposition}) - \sigma(\text{actuelle})$.
- **Pourquoi pas SHAP :** une répartition vient d'un calcul, pas d'un modèle appris : la décomposition est exacte et se vérifie à la main. Le rendement attendu, seule partie apprise, s'explique dans le score de chaque actif (F-AI-10).
- **Exemple calculé à la main :** deux lignes sans lien, à 20 % et 30 % de volatilité. De 50/50 à 60/40 : la variance passe de 0,0325 à 0,0288, la volatilité de 18,03 % à 16,97 %. Risque par ligne : 5,55 et 12,48 points avant, 8,49 et 8,49 après. $\Delta$ : **+2,94** et **-4,00** points ; somme -1,06 point.
- **Implémentation :** `ai-service/app/domain/portfolio_recommendation.py` (`risk_change_of`, `risk_change_sentence`)
- **Tests :** `test_portfolio_recommendation.py`, `test_portfolio_recommendation_integration.py`
- **Affichage :** portefeuille › Recommandations › Pourquoi le risque change ?

### F-AI-21 — Le poids des mots d'un titre

- **Exigences :** XAI-00, IA-SNT-01, ADR-028 D15.
- **Méthode :** chaque variable de SHAP dit si un mot reste dans le titre ; le fond est le titre vide. Score du modèle $s = \text{positif} - \text{négatif}$ ; $s(\text{titre}) = s(\varnothing) + \sum_i e_i$. Jusqu'à 8 mots, les 256 combinaisons sont lues et le résultat est exact ; au-delà, elles sont échantillonnées.
- **Contrôle :** LIME sur le texte, 128 versions du titre.
- **Exemple calculé à la main :** un modèle linéaire donne +0,5 à « profits », -0,3 à « fall », 0 à « today ». Pour « Profits fall today », les effets valent **+0,5**, **-0,3** et **0** ; le score, **+0,2**.
- **Implémentation :** `ai-service/app/ml/sentiment_explanations.py` (`explain_title`), `app/domain/title_explanation.py`
- **Tests :** `test_sentiment_explanations.py`, `test_title_explanation.py`, `test_title_explanation_integration.py`
- **Affichage :** fiche actif › Ce que disent les actualités › Pourquoi ?

## Stress testing (F-ST)

### F-ST-01 — Les indicateurs d'une banque

- **Exigences :** ST-MDL-01, ADR-037.
- **Formules, sur le bilan de fin d'année :** solvabilité = fonds propres / actifs pondérés ; créances classées = encours classé / engagements ; coût du risque = dotations / crédits ; ROA = résultat net / total actif ; ROE = résultat net / fonds propres ; marge nette = marge / total actif ; liquidité = actifs liquides / dépôts.
- **Exemple calculé à la main :** banques islamiques, 2024 : $754 / 11\,253,7 =$ **6,7 %** ; $94 / 9\,068 =$ **1,04 %**.
- **Implémentation :** `risk-lab/app/domain/bank_panel.py` (`indicators_of`)
- **Tests :** `test_bank_panel.py` (les indicateurs retrouvent les ratios publiés)
- **Affichage :** Stress testing › détail d'une banque.

### F-ST-02 — Le profil d'un groupe de banques

- **Exigences :** ST-BNK-01, ADR-037 D1.
- **Fonds propres :** résultat net / ROE publié. **Actifs pondérés :** fonds propres / ratio de solvabilité publié. **Engagements :** encours classé / part des créances classées.
- **Banques islamiques :** total actif = part du secteur × total du secteur. **Banques conventionnelles :** le secteur moins les banques islamiques, poste par poste.
- **Exemple calculé à la main :** $125 / 11,2\,\% = 1\,116,1$ MDT de fonds propres ; $1\,116,1 / 13,4\,\% = 8\,328,9$ MDT d'actifs pondérés ; $7,1\,\% \times 174\,339 = 12\,378,1$ MDT de total actif.
- **Limite :** le ROE publié se calcule sur des fonds propres moyens : les fonds propres déduits sont une estimation.
- **Implémentation :** `risk-lab/app/domain/bank_panel.py`
- **Tests :** `test_bank_panel.py`
- **Affichage :** Stress testing › détail d'une banque, avec ses hypothèses.

### F-ST-03 — Les créances classées sous un scénario

- **Exigences :** ST-MDL-01, ADR-037 D2.
- **Formule :** $NPL_t = NPL_{t-1} \cdot \exp(\beta_{PIB} \cdot \Delta PIB_t + \beta_U \cdot (U_t - U_{t-1}) + \beta_r \cdot (r_t - r_{t-1})) + d_t$, où $d_t$ est le choc direct de défaut, et chaque écart se lit par rapport à la trajectoire de base.
- **Estimation :** moindres carrés sur 24 années de variation relative du ratio moyen de prêts non performants (FDIC). Une variable au mauvais signe sort du modèle.
- **Résultat du 06/11/2026 :** $\beta_U = 0,075$ ; $\beta_{PIB} = -0,009$ ; $\beta_r = 0$.
- **Exemple calculé à la main :** 10 % de départ, +2 points de chômage, -4 points de croissance, +1 point de défaut : $10\,\% \times \exp(0,15 + 0,036) + 1 =$ **13,04 %**.
- **Implémentation :** `risk-lab/app/domain/stress_chain.py` (`next_npl_ratio`), `app/ml/reference_satellite.py`
- **Tests :** `test_stress_chain.py`, `test_reference_satellite.py`
- **Affichage :** Stress testing › résultat, Méthode.

### F-ST-04 — Les pertes de crédit (M2)

- **Exigences :** ST-MDL-03, ADR-003 M2.
- **Formule :** perte = nouveaux impayés × taux de perte + stock × couverture × baisse nouvelle des garanties. Taux de perte = couverture × (1 + baisse des garanties), borné à 100 %.
- **Exemple calculé à la main :** de 10 % à 12 % sur 1 000 d'engagements, 50 % de couverture, garanties à -20 % : $20 \times 60\,\% + 100 \times 50\,\% \times 20\,\% = 12 + 10 =$ **22**.
- **Implémentation :** `stress_chain.py` (`credit_loss`)
- **Tests :** `test_stress_chain.py`
- **Affichage :** Stress testing › Pertes de crédit.

### F-ST-05 — Les pertes de marché (M2, M5)

- **Exigences :** ST-MDL-03, ADR-003 M2 et M5.
- **Formule :** titres × duration × hausse nouvelle du taux. Conventionnelle : plus la part en actions × baisse nouvelle des marchés. Islamique : plus les financements participatifs × baisse des marchés, et les biens loués × valeur résiduelle × baisse des garanties.
- **Exemple calculé à la main :** 200 de titres, 3 ans, +2 points : **12** ; 10 % en actions, marchés à -30 % : **6**. Islamique : $50 \times 30\,\% = 15$ ; $100 \times 30\,\% \times 20\,\% = 6$.
- **Implémentation :** `stress_chain.py` (`market_loss`)
- **Tests :** `test_stress_chain.py` (une obligation ne perd qu'une fois tant que le taux reste haut)
- **Affichage :** Stress testing › Pertes de marché.

### F-ST-06 — La marge sous un choc de taux (M1)

- **Exigences :** ST-BNK-03, ADR-003 M1.
- **Formule :** conventionnelle : $-$ gap × total actif × taux. Islamique : $-$ part reversée × dépôts participatifs × taux (risque commercial déplacé) ; la marge des Mourabaha ne bouge pas.
- **Exemple calculé à la main :** 1 200 d'actifs, gap de 5 %, +3 points : **-1,8**. 200 de dépôts participatifs, 50 % reversés, +3 points : **-3**.
- **Implémentation :** `stress_chain.py` (`_margin_change`)
- **Tests :** `test_stress_chain.py`
- **Affichage :** Stress testing › Marge nette.

### F-ST-07 — Le partage des pertes (M3)

- **Exigences :** ST-BNK-03, ADR-003 M3.
- **Formule :** part financée = dépôts participatifs / financements ; absorbé = perte × part financée × $(1 - \alpha)$. Le reste va à la banque.
- **Exemple calculé à la main :** perte de 100, 200 sur 800 financés, $\alpha = 0,35$ : $100 \times 25\,\% \times 65\,\% =$ **16,25** absorbés, **83,75** pour la banque.
- **Implémentation :** `stress_chain.py` (`shared_loss`)
- **Tests :** `test_stress_chain.py`
- **Affichage :** Stress testing › ce que les titulaires absorbent.

### F-ST-08 — La liquidité (M7)

- **Exigences :** ST-MDL-01, ADR-003 M7.
- **Formule :** retraits = dépôts × 0,5 % par point de croissance perdu ; plus dépôts participatifs × 2 % par point de taux non reversé. Actifs liquides et dépôts baissent d'autant.
- **Exemple calculé à la main :** 1 000 de dépôts, -4 points : **20** de retraits. 200 de dépôts participatifs, +3 points, 50 % reversés : $200 \times 2\,\% \times 1,5 =$ **6**.
- **Implémentation :** `stress_chain.py` (`_outflows`)
- **Tests :** `test_stress_chain.py`
- **Affichage :** Stress testing › Actifs liquides sur dépôts.

### F-ST-09 — Les zones de vulnérabilité

- **Exigences :** ST-MDL-04, ADR-037 D5.
- **Réglable :** l'administrateur règle les seuils orange et rouge (ADR-037 D10) ; les valeurs de cette fiche sont celles par défaut. Le sens de chaque indicateur reste fixe.
- **Règle :** deux seuils par indicateur. Solvabilité : orange sous 12 %, rouge sous 10 %. Une valeur sur le seuil reste dans la zone la plus sûre.
- **Implémentation :** `risk-lab/app/domain/stress_outcome.py` (`zone_of`)
- **Tests :** `test_stress_outcome.py`
- **Affichage :** Stress testing › Zone finale.

### F-ST-10 — Le besoin en capital

- **Exigences :** ST-MDL-05.
- **Formule :** $\max(0, \text{minimum} \times \text{actifs pondérés} - \text{fonds propres au plus bas})$.
- **Exemple calculé à la main :** 10 % de 1 000 = 100 ; il reste 70 : **30**.
- **Implémentation :** `stress_outcome.py` (`capital_need`)
- **Tests :** `test_stress_outcome.py`
- **Affichage :** Stress testing › Besoin en capital.

### F-ST-11 — Le score de résilience

- **Exigences :** ST-MDL-05.
- **Formule :** $100 \times (\text{solvabilité au plus bas} - \text{minimum}) / (\text{départ} - \text{minimum})$, borné entre 0 et 100.
- **Exemple calculé à la main :** départ 14 %, plus bas 12 %, minimum 10 % : **50**.
- **Implémentation :** `stress_outcome.py` (`resilience_score`)
- **Tests :** `test_stress_outcome.py`
- **Affichage :** Stress testing › Verdict, pastille « Résilience » avec la marge au seuil, en couleur neutre : le score mesure une marge, le verdict suit la règle de la BCT (EXT-218, ADR-100 D1) ; Par type de banque.

### F-ST-12 — La plausibilité d'un scénario

- **Exigences :** ST-SCN-11, ADR-037 D6.
- **Formule :** $d^2 = z^\top \Sigma^{-1} z + \sum_j (o_j / u_j)^2$ sur l'année la plus extrême, où $z$ regroupe croissance, chômage, taux et marchés, $\Sigma$ leur covariance historique, $o_j$ les chocs sans historique et $u_j$ leur repère. Indice = $100 \cdot \exp(-d^2 / (2 \cdot 7))$.
- **Exemple calculé à la main :** variables indépendantes d'écart type 1, écarts de 2 et 1, et 3 points de défaut : $d^2 = 4 + 1 + 9 = 14$ ; indice = $100 \cdot e^{-1} =$ **36,8**.
- **Limite :** l'indice classe ; ce n'est pas une probabilité.
- **Implémentation :** `risk-lab/app/domain/scenario_plausibility.py`
- **Tests :** `test_scenario_plausibility.py`
- **Affichage :** Stress testing › Quels scénarios comptent.

### F-ST-13 — Monte Carlo

- **Exigences :** ST-SCN-02, ADR-037 D6.
- **Méthode :** 2 000 années $\sim \mathcal{N}(0, \Sigma)$ (Cholesky), graine 20261106, prolongées sur 3 ans ; on projette la banque, et on retient le tirage au quantile 95 % de la solvabilité au plus bas.
- **Implémentation :** `risk-lab/app/ml/scenario_generation.py` (`monte_carlo`)
- **Tests :** `test_scenario_generation.py` (le scénario retenu redonne la solvabilité annoncée ; même graine, même scénario)
- **Affichage :** Stress testing › Générer un scénario.

### F-ST-14 — Le stress test inversé

- **Exigences :** ST-SCN-02, ADR-037 D6.
- **Méthode :** $g$ = gradient de la solvabilité par différences finies ; sens $s = \Sigma g$ normé en distance de Mahalanobis ; dichotomie sur l'ampleur $k$ telle que la solvabilité au plus bas vaille le seuil.
- **Pourquoi $\Sigma g$ :** à perte donnée, c'est le choc de plus petite distance de Mahalanobis (minimiser $z^\top \Sigma^{-1} z$ sous $g^\top z$ fixé donne $z \propto \Sigma g$).
- **Implémentation :** `scenario_generation.py` (`reverse_stress_test`)
- **Tests :** `test_scenario_generation.py` (la solvabilité atteint le seuil à 0,1 point près)
- **Affichage :** Stress testing › Générer un scénario.

### F-ST-15 — La comparaison des modèles sur une crise

- **Exigences :** ST-MDL-07, ADR-037 D7.
- **Mesures :** $RMSE = \sqrt{\frac{1}{n}\sum (y_i - \hat y_i)^2}$ ; $MAE = \frac{1}{n}\sum |y_i - \hat y_i|$ ; $R^2 = 1 - \frac{\sum (y_i - \hat y_i)^2}{\sum (y_i - \bar y)^2}$. Un $R^2$ négatif : le modèle fait moins bien que la moyenne.
- **Exemple calculé à la main :** réel (1, 3), prédit (2, 2) : RMSE = **1**, MAE = **1**, $R^2 = 1 - 2/2 =$ **0**.
- **Découpage :** apprentissage jusqu'en 2006, test sur 2007 à 2010 ; aucune ligne de test n'entre dans l'apprentissage (test dédié).
- **Implémentation :** `risk-lab/app/ml/stress_models.py`
- **Tests :** `test_stress_models.py`, `test_model_comparison_integration.py`
- **Affichage :** Stress testing › Modèles.

### F-ST-19 — Les niveaux de sévérité

**Définition.** Chaque choc, chaque année, multiplié par le facteur du niveau : Faible ×0,5, Modéré ×1 (le scénario tel qu'écrit), Sévère ×2.

**Calibrage (EXT-135, ADR-089).** La récession au niveau Sévère : +6 points de chômage et −12 points de croissance en trois ans. L'adverse de l'EBA 2025 (zone UE) : +6,1 points de chômage en 2027 et −10,9 points de croissance cumulée par rapport à sa référence ; le sévèrement adverse de la Réserve fédérale 2026 : chômage à 10 %.

**Exemple à la main.** Récession, première année, croissance −4 : Faible −2, Modéré −4, Sévère −8.

**Test :** `test_each_level_multiplies_every_shock_by_hand`, `test_a_harsher_level_never_leaves_a_bank_better_off`.

### F-ST-20 — Le point de rupture

**Définition.** Le plus petit k tel que la solvabilité au plus bas sous k × scénario passe sous le minimum (10 %) ; dichotomie sur [0 ; 8], précision 0,01. « Déjà sous le minimum » si k = 0 suffit ; « résiste » au-delà de 8.

**Exemple à la main.** Fonds propres 100, actifs pondérés 800 (12,5 %), couverture des impayés 50 % : un point de défauts coûte 10 × 50 % = 5. Pour descendre à 10 %, il faut perdre 20 : **k = 4**.

**Unité :** multiple du scénario joué. **Test :** `test_four_times_the_scenario_by_hand`, `test_the_multiple_brings_solvency_to_the_threshold`.

### F-ST-21 — La sensibilité en tornade

**Définition.** Pour chaque variable, un choc type ajouté au scénario toutes les années, défavorable puis favorable ; la barre est l'écart de la solvabilité au plus bas, en points. Chocs types : croissance −1 point, chômage +1 point, taux +1 point, marchés −10 %, défauts +1 point, garanties −10 %, revenus −10 %.

**Exemple à la main.** Même banque, +1 point de défauts trois ans de suite : 3 × 5 = 15 de pertes, 85 / 800 = 10,625 %, soit **−1,875 point**. Le côté favorable ne reprend rien : 0.

**Test :** `test_one_point_of_defaults_a_year_by_hand`, `test_an_adverse_shock_never_improves_the_bank`.

### F-ST-22 — Le risque de crédit de Vasicek

**Définitions.** PD de départ = coût du risque ÷ taux de perte. PD de l'année = PD de départ + défauts ajoutés par le scénario ÷ encours sains. Perte attendue = PD × taux de perte × encours sains. Corrélation de Bâle II (entreprises) : ρ = 0,12 × w + 0,24 × (1 − w), w = (1 − e^(−50 PD)) / (1 − e^(−50)). PD d'une année au quantile q : Φ((Φ⁻¹(PD) + √ρ Φ⁻¹(q)) / √(1 − ρ)). Fréquence d'une année de PD p : 1 / (1 − Φ(z)), z = (√(1 − ρ) Φ⁻¹(p) − Φ⁻¹(PD)) / √ρ.

**Exemples à la main.** PD 1 % : ρ = 0,19278 ; PD au quantile 99,9 % : (−2,326348 + 0,439072 × 3,090232) / 0,898452 = −1,079093, Φ = **14,03 %**. Coût du risque 0,8 %, taux de perte 50 % : PD de **1,6 %** ; un point de créances classées en plus sur 900 d'encours sains : PD 1,6 % + 1/90 = 2,711 %, perte attendue 2,711 % × 0,5 × 900 = **12,2**.

**Hypothèses dites à l'écran :** corrélation des entreprises, sans ajustement de maturité ; taux de perte = couverture publiée. **Source :** Comité de Bâle, *An Explanatory Note on the Basel II IRB Risk Weight Functions*, 2005. **Test :** `TestVasicek` (6 tests).

### F-ST-23 — La comparaison aux pairs publiés

**Définition.** Baisse = solvabilité de départ − solvabilité au plus bas, en points. Position = part des banques d'un exercice publié (EBA 2025, Fed 2026) dont la baisse du CET1 est plus faible ; médiane et quartiles par interpolation linéaire entre rangs.

**Exemple à la main.** Baisses publiées 1, 2, 3, 4 points ; notre banque perd 3,5 points : plus forte que **75 %** ; médiane **2,5**.

**Limites dites à l'écran :** ratio de solvabilité de la BCT contre ratio CET1, scénarios différents. **Test :** `TestPeers`.

### F-ST-24 — La liquidité sous stress

**Définitions.** LCR(t) = LCR(0) × [actifs liquides(t) / actifs liquides(0)] / [dépôts(t) / dépôts(0)], seulement si un LCR de départ est publié (secteur : 252,8 % en décembre 2025, BCT). Crédits / dépôts(t) = financements / dépôts(t), cible de 120 % (circulaire BCT n° 2018-10). La sortie de l'année se retrouve depuis le ratio de la chaîne : O = (L₀ − r D₀) / (1 − r).

**Exemple à la main.** Liquidités 100, dépôts 900, crédits 800, croissance −2 points : 900 × 0,5 % × 2 = 9 de retraits. LCR = 200 % × 0,91 / 0,99 = **183,84 %** ; crédits / dépôts = 800 / 891 = **89,79 %**.

**Test :** `TestLiquidity`.

### F-ST-25 — La ruée sur les dépôts et la vente forcée

**Définitions.** Retraits de l'année = dépôts × (0,5 % × points de croissance perdus + part retirée par la ruée). Les actifs liquides paient d'abord ; ce qu'ils ne couvrent pas se paie en vendant des titres en urgence, avec une décote h (10 %, hypothèse affichée, ADR-095 D3) : perte = max(0, retraits − actifs liquides) × h, comptée avec les pertes de marché.

**Exemple à la main.** Dépôts 900, actifs liquides 100, ruée de 20 % : 180 retirés ; il manque 80, vendus avec 10 % de décote : **8** de perte, et plus aucun actif liquide. Ruée de 10 % : 90 retirés, payés par les 100 d'actifs liquides : aucune perte, il en reste 10 pour 810 de dépôts.

**Source de la ruée rejouée en 2023.** Plus de 40 milliards de dollars retirés de Silicon Valley Bank le 9 mars 2023 (Réserve fédérale, revue d'avril 2023, p. 18), pour environ 175,4 milliards de dépôts fin 2022 (FDIC, communiqué PR-16-2023) : 40 / 175,4 = **22,8 %**.

**Test :** `TestNewShocksByHand`.

### F-ST-26 — Les charges suivent l'inflation

**Définition.** Charges en plus = charges d'exploitation × écart d'inflation / 100, seulement si l'écart est positif : une inflation plus basse ne fait rien gagner (prudence, comme pour les autres chocs).

**Exemple à la main.** Charges 25, inflation +4 points : 25 × 4 % = **1,0** de charges en plus, donc 1,0 de fonds propres en moins.

**Test :** `TestNewShocksByHand`.

### F-ST-27 — Une crise rejouée sur les séries publiées d'un pays

**Définitions.** Pour une crise commençant l'année t₀ dans un pays :

- croissance(t) − moyenne de la croissance des trois années d'avant ;
- chômage, inflation, taux : niveau(t) − niveau(t₀ − 1) ;
- marchés : Π (1 + rendement annuel publié) − 1, depuis t₀ ;
- change, pétrole, tourisme : valeur(t) / valeur(t₀ − 1) − 1.

Une série non publiée pour une des années ne donne aucun choc : rien n'est inventé.

**Exemple à la main.** Croissance d'avant 2, 3, 4 % (moyenne 3) ; pendant −1, 1, 2 % : chocs −4, −2, −1 points. Marchés −20 % puis +10 % : 0,8 × 1,1 − 1 = −12 %. Change de 1,25 à 1,50 dinar pour un dollar : +20 %. **Vrai cas, révolution tunisienne :** croissance 2011 −2,047 % contre une moyenne de 3,417 % (2008 à 2010) : **−5,46 points** (Banque mondiale).

**Test :** `test_world_crises.py`.

### F-ST-28 — Variables liées : estimation et déduction

**Estimation.** Pour chaque relation, moindres carrés ordinaires sur les années où toutes les séries sont publiées : y = a + b·x + ε. t = b / écart-type(b), avec écart-type(b)² = σ̂² · [(XᵀX)⁻¹]₁₁ et σ̂² = Σε² / (n − k). La relation est **retenue** si |t| ≥ 2 et si le signe de b est le signe attendu.

**Déduction, année par année** (l'écart d'une variable part de zéro avant le choc) :

- *variation → flux* (tourisme → croissance) : choc(t) = b · (écart_cause(t − retard) − écart_cause(t − retard − 1)) ;
- *flux → niveau* (croissance → chômage, Okun) : choc(t) = choc(t − 1) + b · écart_cause(t − retard) ;
- *niveau → niveau* (inflation → taux) : choc(t) = b · écart_cause(t − retard).

Une variable verrouillée garde la valeur de l'auteur ; l'ordre de calcul est croissance, chômage, taux.

**Exemple à la main.** Tourisme −40, −40, −20 % ; b = 0,1 : variations −40, 0, +20, croissance −4, 0, +2 points. Okun b = −0,2 : chômage +0,8, +0,8, +0,4 points. Avec la croissance verrouillée à −1 point chaque année : chômage +0,2, +0,4, +0,6. Moindres carrés : y = 1 + 2x à ±0,01 près donne b ≈ 2 et R² ≈ 1.

**Test :** `test_variable_links.py`, `test_variable_links_api.py`.

### F-ST-29 — La part de la baisse qu'explique un choc

**Définition.** Avec φᵢ la valeur de Shapley du choc i (F-ST-16, en points de solvabilité, négative quand le ratio baisse) : part(i) = 100 × φᵢ / Σ_{j : φⱼ < 0} φⱼ, pour les seuls chocs qui font baisser le ratio. Les parts font 100 % ensemble ; un choc qui fait remonter le ratio n'a pas de part.

**Phrase.** « Le choc « X » explique P % de la baisse de solvabilité : a points sur les b perdus », pour le choc le plus lourd.

**Exemple à la main.** Effets −3, −1 et +0,5 point : la baisse brute vaut 4 ; parts 3 / 4 = **75 %** et 1 / 4 = **25 %** ; aucune pour le +0,5.

**Test :** `test_stress_attribution.py`.

### F-ST-30 — Le profil de stress d'une banque cotée

**Lignes lues ou calculées** (états financiers, en millions de dinars) : titres = les deux portefeuilles-titres du bilan (commercial et de placement) ; actifs liquides = caisse et avoirs à la BCT + créances sur les banques ; dépôts d'épargne et à terme = dépôts de la clientèle − dépôts à vue ; marge d'intérêts = intérêts perçus − intérêts encourus ; commissions nettes = perçues − encourues ; autres revenus = gains sur titres commerciaux + revenus des titres de placement ; charges = personnel + charges générales + amortissements ; coût du risque = dotations nettes sur créances et sur titres de placement.

**Lignes estimées quand la banque ne les publie pas** (ratios du secteur conventionnel, F-ST-02) : engagements = créances nettes × (engagements / créances du secteur) ; créances classées = taux publié, sinon taux du secteur, × engagements ; provisions = couverture publiée, sinon celle du secteur, × créances classées ; actifs pondérés = capitaux propres ÷ ratio de solvabilité publié, sinon total des actifs × (actifs pondérés / total des actifs du secteur).

**Exemple à la main.** Actifs 1 000, créances nettes 600, capitaux propres 100 ; secteur : engagements / créances 1,2, taux de classées 15 %, couverture 80 %, densité 0,6. Engagements 600 × 1,2 = **720** ; classées 15 % × 720 = **108** ; provisions 80 % × 108 = **86,4** ; actifs pondérés 1 000 × 0,6 = **600**. Avec un ratio de solvabilité publié de 20 % : 100 ÷ 0,20 = **500**.

**Contrôle de relevé.** Intérêts perçus − encourus + commissions perçues − encourues + gains et revenus des titres = produit net bancaire publié, pour chaque banque (BIAT : 1 501,115 − 843,062 + 280,684 − 3,847 + 170,060 + 374,764 = **1 479,714** MDT, p. 4).

**Banque islamique cotée** (Wifak Bank, 19/11/2026) : les comptes d'investissement (Istithmar) sont des dépôts participatifs, mis à part ; épargne et terme = dépôts − dépôts à vue − dépôts participatifs : 1 160,702 − 304,551 − 413,533 = **442,618** MDT (p. 26). Ses estimations éventuelles prennent les ratios du groupe islamique de la BCT, et la méthode le dit.

**Test :** `test_listed_banks.py`.

### F-ST-31 — Une banque de l'EBA sous le scénario de l'ESRB, comparée à l'EBA

**Profil** (EBA, transparence 2025, fin 2024, M EUR) : prêts nets = prêts bruts au coût amorti − dépréciations ; fonds propres = CET1 *fully loaded* ; actifs pondérés = montant total d'exposition au risque ; marge = intérêts perçus − versés ; charges = administratives + amortissements ; créances classées = prêts en stade 3, couverts par leurs dépréciations.

**Scénario** (ESRB, 20/01/2025) : pour la croissance, le chômage, l'inflation et le taux long, choc(t) = adverse(t) − base(t). Pour l'immobilier résidentiel, écart cumulé : choc(t) = Π(1 + adverse) ÷ Π(1 + base) − 1.

**Comparaison** : baisse = CET1 de départ − CET1 au plus bas, en points ; écart = notre baisse − baisse de l'EBA. Corrélation des rangs de Spearman : la corrélation de Pearson des rangs, un ex aequo prenant la moyenne de ses rangs ; sans ex aequo, ρ = 1 − 6 Σd² ÷ (n(n² − 1)), d l'écart des rangs d'une banque. Elle est dite en mots dans la phrase de validation : sous 0,2 en valeur absolue, aucun classement commun ; 0,4 faible ; 0,7 à peu près ; au-delà, le même.

**Exemples à la main.** Base +2 % deux ans, adverse −5 % puis −10 % : 0,95 ÷ 1,02 − 1 = **−6,86 %**, puis 0,95 × 0,90 ÷ 1,02² − 1 = **−17,82 %**. EBA de 14 à 11 %, nous de 14,5 à 10 % : baisses 3 et 4,5, écart **+1,5 point**. Rangs (1, 2, 3) et (1, 3, 2) : Σd² = 2, ρ = 1 − 12 ÷ 24 = **0,5**. Avec ex aequo, valeurs (1, 1, 2) contre (1, 2, 3) : rangs (1,5 ; 1,5 ; 3) et (1 ; 2 ; 3), ρ = **0,866**.

**Test :** `test_eba_banks.py`, `test_international_banks_api.py`.

### F-ST-32 — Les canaux de perte d'une banque européenne, et leur recalage hors échantillon

**Canaux** (expositions de fin 2024, transparence 2025 de l'EBA, M EUR ; chocs du scénario adverse de l'ESRB pour le pays de la banque, en écart à la base ; RWA = actifs pondérés) :

| Canal | Formule |
|---|---|
| Notre chaîne | notre baisse de CET1, en points (F-ST-31) |
| Entreprises | crédit aux entreprises ÷ RWA × recul cumulé du PIB (somme des trois écarts de croissance, signe inversé) |
| Immobilier résidentiel | crédit garanti par l'immobilier résidentiel ÷ RWA × plus forte baisse cumulée des prix du logement |
| Autre détail | autre crédit aux ménages ÷ RWA × plus forte hausse du chômage |
| Souverains | Σ pays émetteurs (titres à la juste valeur hors transaction × milieu de la tranche d'échéance × max(hausse des taux longs de l'émetteur, 0) ÷ 100) ÷ RWA × 100 ; un émetteur sans trajectoire prend celle du pays de la banque |
| Marché | RWA du risque de marché ÷ RWA × plus forte baisse des actions |
| Opérationnel | RWA du risque opérationnel ÷ RWA × 100 |
| Résultat avant provisions | − (intérêts reçus − versés + commissions nettes + autres revenus − charges administratives − amortissements) × 3 ÷ RWA × 100 |
| Modèles internes | expositions en IRB ÷ expositions totales × 100 |

**Recalage.** Baisse EBA ≈ a + Σ wₖ × canalₖ, par moindres carrés avec wₖ ≥ 0 (la constante a est libre). Le résultat avant provisions entre en négatif : son poids positif dit qu'il absorbe des pertes. La liste des canaux et les signes sont fixés avant tout calcul.

**Validation hors échantillon.** Les 56 banques sont rangées par LEI. Cinq blocs : la banque de rang i est dans le bloc i mod 5, et elle est prédite par un modèle ajusté sur les quatre autres blocs. Une banque à la fois : ajusté sur les 55 autres. Un pays à la fois : ajusté sans aucune banque du pays. Moitié : rangs pairs pour calibrer, impairs pour valider. Mesures sur les prédictions hors échantillon seulement : corrélation des rangs (F-ST-31), écart moyen |prédit − EBA|, banques à un et deux points près.

**Exemples à la main.** Canaux : RWA 1 000 ; entreprises 400, PIB −3, −2, +1 : 0,4 × 4 = **1,6** ; souverains 200 M EUR × an à +1,0 point et 100 à +0,4 : (2 + 0,4) ÷ 1 000 × 100 = **0,24 point** ; résultat 100 − 40 + 20 + 5 − 45 − 5 = 35, × 3 ÷ 1 000 × 100 = **−10,5**. Recalage : quarante banques fictives dont la baisse vaut exactement 1 + 0,5 × détail − 0,3 × résultat : le recalage retrouve **1 ; 0,5 ; 0,3**, et l'écart hors échantillon est nul. Si la baisse décroît avec le détail, son poids reste **0**.

**Garde-fous contre la triche.** Aucune donnée des résultats du stress test n'entre dans les canaux. Changer la baisse publiée d'une banque ne change pas sa propre prédiction (cinq blocs, une banque, un pays) : c'est testé.

**Unité :** points de CET1. **Source :** EBA, transparence 2025 (`tr_cre.csv`, `tr_sov.csv`, `tr_oth.csv`) ; ESRB, scénario du 20/01/2025. **Test :** `test_eba_channels.py`, `test_eba_recalibration.py` ; résultat publié dans `docs/evaluations/stress-testing-validation-eba.md`.

## Actuariat (F-ACT)

*Prévu en Phase 9 : prime pure, prime commerciale, GLM Poisson / Gamma / Tweedie, Gini et courbe de Lorenz, Chain-Ladder, Mack, Bornhuetter-Ferguson, IBNR, probabilité de ruine.*

### F-ST-16 — La valeur de Shapley exacte

**Définition.** La part d'un joueur *i* parmi *N* est son apport moyen, sur tous les ordres d'arrivée possibles :

φᵢ = Σ_{S ⊆ N∖{i}} [ |S|! (|N| − |S| − 1)! / |N|! ] × [ v(S ∪ {i}) − v(S) ]

Ici, les joueurs sont les chocs du scénario, et v(S) est l'écart de solvabilité, en points, quand seuls les chocs de S sont joués. Les parts s'additionnent : Σ φᵢ = v(N) − v(∅).

**Exemple à la main.** v(∅) = 0, v(a) = 1, v(b) = 2, v(a, b) = 4. Pour a : ½ × (1 − 0) + ½ × (4 − 2) = 1,5. Pour b : ½ × (2 − 0) + ½ × (4 − 1) = 2,5. Somme : 4 = v(a, b). Second exemple, le jeu des gants : un gant gauche, deux droits, une paire vaut 1 : 2/3 pour le gauche, 1/6 pour chaque droit.

**Unité :** points de solvabilité. **Source :** L. S. Shapley, « A Value for n-Person Games », *Contributions to the Theory of Games II*, 1953. **Test :** `test_two_players_by_hand`, `test_the_glove_game_by_hand`, `test_the_shocks_add_up_to_the_lost_solvency`.

### F-ST-17 — L'écart entre deux banques

**Définition.** La seconde banque est ramenée à la taille de la première : chaque poste est multiplié par `total_assets₁ / total_assets₂`. Les joueurs sont les groupes de postes (F-ST-16), et v(S) est l'écart de solvabilité de la première banque quand les groupes de S sont repris de la seconde. Les parts redonnent : Σ φᵢ = écart₂ − écart₁.

**Exemple à la main.** Une banque de 10 000 MDT avec 1 200 de fonds propres et une de 5 000 avec 400 : la seconde est multipliée par 2, soit 10 000 et 800. Son ratio de fonds propres sur actifs reste de 8 %.

**Unité :** points de solvabilité. **Test :** `test_changing_the_size_of_a_bank_changes_none_of_its_ratios`, `test_the_factors_add_up_to_the_gap_between_two_banks`, `test_two_identical_banks_have_no_gap`.

### F-ST-18 — Les pertes par canal

**Définition.** Crédit, marché et autres revenus sont la somme des pertes de chaque année. La marge est le reste : baisse des fonds propres − crédit − marché − autres revenus. Les quatre redonnent donc la baisse des fonds propres.

**Exemple à la main.** Fonds propres de 1 000, puis 800. Crédit 120, marché 50, autres revenus 10 : marge = 200 − 120 − 50 − 10 = 20.

**Parts.** Chaque part se calcule sur les seuls canaux en perte : elles font 100 %, et un canal qui rapporte (une marge qui s'élargit) n'a pas de part. Pertes moins gains redonnent la baisse des fonds propres.

**Unité :** millions de dinars. **Tests :** `test_the_channels_add_up_to_the_fall_of_equity`, `test_the_channel_shares_make_100_percent_of_the_losses` (risk-lab) ; `terminal.test.ts` (« les canaux de pertes », web).

**Affichage :** Stress testing › Pertes par canal (EXT-220, ADR-100 D3) : l'anneau des canaux en perte, la marge en gain dessous, la perte nette égale aux « Pertes cumulées » du verdict.

### F-ACT-01 — Fréquence, coût moyen et prime pure d'un portefeuille

**Définition.** Fréquence = sinistres / années d'exposition. Coût moyen = charge / sinistres. Prime pure = charge / années d'exposition, soit fréquence × coût moyen.

**Exemple à la main.** Deux contrats, 1 an et 3 ans, 2 sinistres pour 900 EUR : fréquence 2 / 4 = 0,5 par an ; coût moyen 900 / 2 = 450 EUR ; prime pure 900 / 4 = 225 EUR, soit 0,5 × 450.

**Unité :** sinistres par an, euros, euros par an. **Test :** `test_the_summary_by_hand`.

### F-ACT-02 — La prime pure d'un contrat

**Définition.** Prime pure = fréquence × coût moyen, chacun prédit pour ce contrat. Un modèle Tweedie prédit directement la prime pure.

**Exemple à la main.** 0,08 sinistre par an à 1 900 EUR : 0,08 × 1 900 = 152 EUR par an.

**Unité :** euros par an. **Test :** `test_the_premium_is_the_frequency_times_the_mean_cost`.

### F-ACT-03 — La part couverte : franchise et plafond

**Définition.** Part = E[(min(X, L) − d)⁺] / E[X], sur les sinistres observés, avec X le coût, d la franchise, L le plafond. Un sinistre sous la franchise ne coûte rien à l'assureur ; au-dessus du plafond, il s'arrête au plafond.

**Exemple à la main.** Sinistres de 100 et 300 EUR, soit 200 en moyenne. Franchise 150 : 0 et 150 payés, 75 en moyenne, part de 37,5 %. Plafond 200 : 100 et 200 payés, part de 75 %. Franchise 50 et plafond 200 : 50 et 150 payés, part de 50 %.

**Unité :** part de 0 à 1. **Test :** `test_a_deductible_by_hand`, `test_a_limit_by_hand`, `test_a_deductible_and_a_limit_together_by_hand`.

### F-ACT-04 — La prime commerciale

**Définition.** Prime commerciale = prime pure / (1 − frais − bénéfice). Les chargements sont des parts du tarif, pas de la prime pure.

**Exemple à la main.** Prime pure 70 EUR, frais 25 %, bénéfice 5 % : 70 / 0,70 = 100 EUR, dont 25 de frais, 5 de bénéfice et 70 pour les sinistres. Ajouter 30 % à 70 donnerait 91 EUR : il manquerait de quoi payer les chargements promis.

**Arrondi :** au centime, arrondi bancaire (`HALF_EVEN`). **Test :** `test_loadings_are_shares_of_the_price_not_of_the_pure_premium`.

### F-ACT-05 — La courbe de Lorenz et l'indice de Gini

**Définition.** Les contrats sont classés du moins risqué au plus risqué selon le tarif. La courbe porte, pour chaque part de l'exposition, la part de la charge observée. Gini = 1 − 2 × aire sous la courbe.

**Exemple à la main.** Deux contrats d'un an, un seul sinistré et bien classé : la courbe passe par (0 ; 0), (0,5 ; 0), (1 ; 1). Aire = 1/4, Gini = 1/2. Mal classés, le Gini vaut −1/2.

**Unité :** sans unité. **Source :** Frees, Meyers et Cummings, « Summarizing Insurance Scores Using a Gini Index », *JASA*, 2011. **Test :** `test_the_gini_by_hand`.

### F-ACT-06 — L'incertitude d'un tarif

**Définition.** Le tarif est réappris 6 fois sur un tirage avec remise. Pour chaque contrat, (q90 − q10) / (2 × médiane) ; la marge est la médiane sur 1 000 contrats. L'intervalle affiché vaut prime × (1 ± marge).

**Exemple à la main.** Cinq réapprentissages donnent 80, 90, 100, 110, 120. Par interpolation, q10 = 84, q90 = 116, médiane 100 : 32 / 200 = 16 %.

**Limite :** cette marge mesure le modèle, pas le hasard des sinistres. **Test :** `test_the_spread_by_hand`.

### F-ACT-07 — La part de chaque variable, en euros

**Définition.** La valeur de Shapley (F-ST-16), avec v(S) = moyenne de la prime prédite quand le contrat garde ses valeurs sur les variables de S et que le reste vient de 48 contrats de fond. Les parts s'additionnent : Σ φᵢ = prime du contrat − prime moyenne du fond.

**Exemple à la main.** Celui de F-ST-16 : v(∅) = 0, v(a) = 1, v(b) = 2, v(a, b) = 4 donne 1,5 et 2,5.

**Unité :** euros de prime pure, avant franchise et plafond. **Test :** `test_the_shares_add_up_to_the_gap_with_the_average_contract`, sur les trois algorithmes.

### F-ACT-08 — La marge et le ratio sinistres sur primes

**Définition.** Marge = primes collectées − sinistres attendus. Ratio = sinistres / primes.

**Exemple à la main.** 100 EUR de primes, 70 EUR de sinistres attendus : marge de 30 EUR, ratio de 70 %. Si 85 EUR de sinistres sont observés, le ratio observé vaut 85 %.

**Franchise sur le portefeuille.** Deux sinistres pour 600 EUR, soit 300 chacun ; franchise 100 : 2 × 200 = 400 EUR payés. Plafond 250 : 2 × 250 = 500 EUR.

**Unité :** euros, part des primes. **Test :** `test_the_margin_by_hand`, `test_a_deductible_applies_to_each_claim`, `test_a_limit_applies_to_each_claim`.

### F-ACT-09 — La probabilité de sinistre et sa calibration

**Définition.** Le modèle prédit P(au moins un sinistre) pour un contrat, avec son exposition en variable. La probabilité affichée vaut pour un an d'exposition.

La calibration classe les contrats par probabilité annoncée, en 10 tranches de même taille, et compare, dans chaque tranche, la moyenne annoncée à la part de contrats sinistrés.

Le score de Brier vaut la moyenne de (p − y)², avec y = 1 si le contrat est sinistré.

**Exemple à la main.** Deux contrats annoncés à 0,1 et 0,4, le second sinistré : (0,01 + 0,36) / 2 = 0,185.

**Unité :** probabilité. **Source :** G. W. Brier, « Verification of Forecasts Expressed in Terms of Probability », *Monthly Weather Review*, 1950. **Test :** `test_the_brier_score_by_hand`, `test_the_calibration_by_hand`.

### F-ACT-10 — Chain-Ladder

**Définition.** Rapport d'un âge au suivant : f = Σ C(i, k+1) / Σ C(i, k), sur les années connues aux deux âges. Charge finale = dernier montant connu × produit des rapports restants. Provision = charge finale − dernier montant connu.

**Exemple à la main.** Triangle 100, 150, 165 / 110, 168 / 120. f₁ = 318 / 210 = 1,5143 ; f₂ = 165 / 150 = 1,1. Charges finales : 165 ; 168 × 1,1 = 184,8 ; 120 × 1,5143 × 1,1 = 199,886. Provisions : 0 + 16,8 + 79,886 = 96,686.

**Source :** T. Mack, « Distribution-free Calculation of the Standard Error of Chain Ladder Reserve Estimates », *ASTIN Bulletin*, 1993. **Test :** `test_chain_ladder_by_hand`, `test_chain_ladder_gives_the_published_reserves` (52 135 sur RAA, 18 680 856 sur GenIns).

### F-ACT-11 — L'erreur de Mack

**Définition.** L'écart-type de la provision Chain-Ladder, tiré de la dispersion des rapports autour de leur moyenne, sans supposer de loi. Calculée par le paquet `chainladder`.

**Limite :** 26 881 sur RAA, pour 26 909 chez Mack : le dernier sigma s'extrapole différemment selon les outils (ADR-038 D7).

**Unité :** celle du triangle. **Test :** `test_a_reserving_study_compares_the_methods_and_stays_available`.

### F-ACT-12 — Bornhuetter-Ferguson

**Définition.** Provision d'une année = a priori × (1 − 1 / rapport total restant).

**Exemple à la main.** Avec le triangle de F-ACT-10 et un a priori de 200 : année 3, rapport 1,5143 × 1,1 = 1,6657, part à venir 1 − 1 / 1,6657 = 39,97 %, provision 79,93. Année 2 : 200 × (1 − 1 / 1,1) = 18,18.

**Rétro-test.** La dernière diagonale est cachée. Chain-Ladder prévoit dernier montant × (rapport − 1). Sur ce triangle, un an plus tôt, 100 devient 150, soit 1,5 : l'année 2 devait gagner 110 × 0,5 = 55 ; elle a gagné 58.

**Source :** R. Bornhuetter et R. Ferguson, « The Actuary and IBNR », *Proceedings of the CAS*, 1972. **Test :** `test_bornhuetter_ferguson_by_hand`, `test_the_backtest_by_hand`.

### F-ACT-13 — Le coût payé d'un sinistre, loi lognormale

**Définition.** Avec une moyenne m et un coefficient de variation c : σ² = ln(1 + c²), μ = ln m − σ²/2. Pour une limite u : E[min(X, u)] = m Φ((ln u − μ − σ²)/σ) + u (1 − Φ((ln u − μ)/σ)). Coût payé = E[min(X, L)] − E[min(X, d)].

**Exemple à la main.** m = 100, c = 1 : σ² = ln 2 = 0,6931 ; μ = ln 100 − 0,3466 = 4,2586.

**Unité :** devise du produit. **Test :** `test_the_lognormal_parameters_by_hand`, `test_the_formula_agrees_with_a_large_sample`.

### F-ACT-14 — La charge annuelle de sinistres

**Définition.** S = X₁ + … + X_N, avec N de loi de Poisson de paramètre (contrats × fréquence), et chaque Xᵢ lognormal, après franchise et plafond. Simulation par Monte Carlo, graine fixée.

**Contrôle.** E[S] = contrats × fréquence × coût payé (F-ACT-13). La moyenne simulée doit s'en approcher.

**Exemple à la main.** 1 000 contrats à 8 % et 2 000 EUR : 80 sinistres, 160 000 EUR attendus par an.

**Unité :** devise du produit par an. **Test :** `test_the_simulated_mean_agrees_with_the_formula`.

### F-ACT-15 — La probabilité de ruine et l'intervalle de Wilson

**Définition.** Capital(t) = capital de départ + t × primes nettes − somme des sinistres. Une simulation est ruinée si Capital(t) ≤ 0 pour une fin d'année t, même si une année suivante remonte. Probabilité = part des simulations ruinées.

**Intervalle à 95 %, méthode de Wilson :** (p + z²/2n ± z √(p(1−p)/n + z²/4n²)) / (1 + z²/n), z = 1,96.

**Exemple à la main.** Capital 100, primes nettes 100 par an. Sinistres de 150 puis 200 : fin d'année 1, 50 ; fin d'année 2, −50 : ruine. Aucune ruine sur 1 000 simulations : Wilson donne de 0 à 0,38 %, et non zéro.

**Unité :** probabilité. **Source :** E. B. Wilson, « Probable Inference », *JASA*, 1927. **Test :** `test_the_ruin_by_hand`, `test_a_recovery_does_not_cancel_a_ruin`, `test_the_wilson_interval_by_hand`, `test_more_capital_never_raises_the_ruin`.

## Fonctionnalités originales (F-EXT)

### F-EXT-01 — Le ratio de Sharpe dégonflé

**Pourquoi.** Parmi N essais sans aucun talent, le meilleur Sharpe dépasse zéro par pur hasard. Le ratio dégonflé mesure ce qui reste une fois ce hasard retiré.

**Repère du hasard.** SR₀ = σ × ((1 − γ) × Φ⁻¹(1 − 1/N) + γ × Φ⁻¹(1 − 1/(N × e))), où σ est l'écart-type des Sharpe des essais et γ = 0,5772 la constante d'Euler-Mascheroni. Avec un seul essai, SR₀ = 0.

**Ratio dégonflé.** DSR = Φ( (SR − SR₀) × √(T − 1) / √(1 − γ₃ × SR + (γ₄ − 1)/4 × SR²) ), avec T le nombre de séances, γ₃ l'asymétrie et γ₄ le kurtosis des rendements journaliers. Sharpe et σ sont journaliers, jamais annualisés ici.

**Exemple à la main.** 10 essais, σ = 0,02 : Φ⁻¹(0,9) = 1,2816 et Φ⁻¹(1 − 1/(10 × 2,7183)) = 1,7885. SR₀ = 0,02 × (0,4228 × 1,2816 + 0,5772 × 1,7885) = 0,02 × 1,5742 = 0,0315.

Puis SR = 0,08, T = 500, loi normale (γ₃ = 0, γ₄ = 3) : (0,08 − 0,0315) × √499 = 1,0839 ; le dénominateur vaut √(1 + 0,5 × 0,0064) = 1,0016 ; 1,0839 / 1,0016 = 1,0822 ; Φ(1,0822) = 0,860.

**Unité :** probabilité. **Source :** D. H. Bailey et M. López de Prado, « The Deflated Sharpe Ratio », *The Journal of Portfolio Management*, 2014. **Test :** `test_the_expected_maximum_by_hand`, `test_the_deflated_sharpe_by_hand`.

### F-EXT-02 — La règle d'avertissement du surapprentissage

**Définition.** L'écran avertit si le Sharpe des séances vues est positif et que :

1. le Sharpe des séances gardées vaut moins de la moitié de celui des séances vues (ou n'existe pas) ;
2. ou le Sharpe dégonflé reste sous 95 %.

**Exemple à la main.** Sharpe vu 2,0, Sharpe gardé 0,9 : 0,9 < 1,0, avertissement. Sharpe gardé 1,2 et dégonflé 0,97 : aucun. Sharpe gardé 1,2 et dégonflé 0,90 : avertissement.

**Séparation.** Les 20 % de séances les plus récentes de la période sont gardées. Sur 100 séances à partir du rang 10, la première séance gardée a le rang 10 + 80 = 90.

**Unité :** règle. **Test :** `test_half_the_sharpe_lost_gives_a_warning`, `test_a_low_deflated_sharpe_gives_a_warning`, `test_a_steady_strategy_gives_no_warning`, `test_the_last_fifth_of_the_period_is_set_aside`.

### F-EXT-03 — Le bootstrap par blocs

**Définition.** Pour chaque séance t de la période : g_t = ouverture_t / clôture_(t−1) et s_t = clôture_t / ouverture_t. Un chemin tire au hasard, avec remise, des blocs de 20 séances consécutives (le bloc reprend au début s'il dépasse la fin), jusqu'à couvrir la période. Puis, en partant de la clôture de la veille de la période :

ouverture'_t = clôture'_(t−1) × g_k, clôture'_t = ouverture'_t × s_k, où k est la séance tirée.

La première séance connue n'a pas de veille : son g vaut 1.

**Paramètres.** 200 chemins, blocs de 20 séances, graine fixe enregistrée avec le résultat. Chaque chemin est rejoué avec le même moteur et les mêmes frais. L'éventail donne, séance par séance, les centiles 5, 50 et 95 de la valeur.

**Exemple à la main.** Clôture de la veille 100. Séance tirée : g = 1,01 et s = 0,98. Ouverture 101, clôture 98,98.

**Unité :** prix, puis valeur du portefeuille en devise de l'instrument. **Source :** H. R. Künstler, « The Jackknife and the Bootstrap for General Stationary Observations », *The Annals of Statistics*, 1989. **Test :** `test_blocks_keep_neighbouring_sessions_together`, `test_a_resampled_history_keeps_the_calendar_and_the_warm_up`, `test_a_period_starting_with_the_history_does_not_read_its_last_session`.

### F-EXT-04 — Les chiffres d'une position fermée

**Définition.** Mouvement du cours = prix moyen de sortie / prix moyen d'entrée − 1. P&L réalisé : F-TRD-09, frais compris. Frais = somme des lignes de frais du journal, sur le même instrument, entre l'ouverture et la fermeture. Gain avant frais = P&L réalisé + frais.

**Exemple à la main.** 10 titres achetés à 100 et revendus à 110, frais 1 + 1 + 2 = 4. Gain avant frais 100, P&L réalisé 96, mouvement +10 %.

**Unité :** devise du portefeuille, et part pour le mouvement. **Test :** `DebriefIntegrationTest.aClosedPositionIsToldWithItsExecutionsFeesAndExit`, `debrief.test.ts`.

### F-EXT-05 — Le sur-trading

**Définition.** Détecté si l'une des deux conditions est vraie :

1. au moins 10 positions fermées en 7 jours glissants ;
2. à partir de 5 positions, frais totaux / somme des gains avant frais des positions gagnantes ≥ 30 %.

Sans gain avant frais, la part n'existe pas et seule la première condition s'applique.

**Exemple à la main.** 5 positions à 7 de net et 3 de frais : 15 de frais pour 50 de gains avant frais, soit 30 % : détecté.

**Unité :** part, et nombre de positions. **Source :** B. M. Barber et T. Odean, « Trading Is Hazardous to Your Wealth », *The Journal of Finance*, 2000 (l'idée que l'activité coûte) ; les seuils sont des choix pédagogiques. **Test :** `TradingHabitsTest` (`feesTakingAThirdOfTheGainsAreOvertrading`, `tenPositionsClosedInAWeekAreOvertradingWhateverTheFees`, `theWeekIsSlidingNotACalendarWeek`).

### F-EXT-06 — L'effet de disposition

**Définition.** À partir de 3 positions gagnantes et 3 perdantes : détention moyenne des pertes ≥ 1,5 × détention moyenne des gains.

**Exemple à la main.** Gains gardés 4 h, pertes gardées 8 h : 8 ≥ 6, détecté. Pertes gardées 6 h : 6 ≥ 6, détecté aussi, le seuil est inclus.

**Unité :** heures. **Source :** H. Shefrin et M. Statman, « The Disposition to Sell Winners Too Early and Ride Losers Too Long », *The Journal of Finance*, 1985 ; le seuil est un choix pédagogique. **Test :** `lossesKeptLongerThanGainsAreTheDispositionEffect`, `theRatioAtOneAndAHalfIsDetected`, `theDispositionEffectNeedsGainsAndLosses`.

### F-EXT-07 — L'absence de stop-loss

**Définition.** Une position est couverte si un stop-loss ou un stop suiveur a existé pendant sa vie ; un take-profit seul ne limite aucune perte. À partir de 3 positions : positions sans couverture / positions ≥ 50 %.

**Exemple à la main.** 2 positions sans stop sur 4 : 50 %, détecté. 1 sur 4 : 25 %, non détecté.

**Unité :** part. **Test :** `halfThePositionsWithoutStopLossIsAHabit`, `oneForgottenStopLossInFourIsNotAHabit`, `aTakeProfitAloneGuardsNoLoss`.

### F-EXT-08 — Le compte d'une stratégie en direct et l'écart au backtest

**Définition.** En partant du capital alloué C :

- achat : capital − (quantité × prix) − frais ; quantité + q ; prix moyen pondéré par les quantités ;
- vente : capital + (quantité × prix) − frais ; quantité − q.

Valeur à un cours P = capital restant + quantité × P. Rendement = valeur / C − 1. Écart = rendement de la marche réelle − rendement du backtest de la même période, en points.

**Exemple à la main.** C = 1 000 USD. Achat de 5 titres à 100 avec 1 de frais : il reste 499. À 110 : 499 + 5 × 110 = 1 049, soit +4,9 %. Backtest de la même période à +6 % : écart de −1,1 point.

**Unité :** devise de l'instrument, et points de rendement. **Test :** `LiveLedgerTest`, `LiveStrategyIntegrationTest.theGapComparesTheMarchToTheSamePeriodBacktest`.

### F-EXT-09 — Le classement du duel

**Définition.** Valeur finale de l'agent = capital × (1 + rendement de l'agent). Les joueurs sont classés par rendement, du meilleur au moins bon. Moins de 0,1 point d'écart : même rang.

**Exemple à la main.** Capital 100 000. Vous +3 %, l'agent +1 %, l'investisseur passif −20 %. Rangs 1, 2, 3 ; valeur de l'agent 101 000 ; vous battez l'agent de 2,0 points.

**Unité :** devise du scénario, et points de rendement. **Test :** `test_scenario_duel_domain.py`, `test_the_standings_and_the_debrief_compare_the_same_capital`.

### F-EXT-10 — Le filtre de conformité islamique

**Définition.** Nombre d'actions ≈ résultat net / bénéfice dilué par action. Capitalisation = cours × nombre d'actions. Part de dette = dette financière / capitalisation. Part de liquidités = trésorerie et équivalents / capitalisation. Part de revenus non conformes = revenus non conformes / chiffre d'affaires. Conforme si l'activité n'est pas exclue et si chaque part reste **strictement** sous son seuil : 30 %, 30 % et 5 % par défaut. Atteindre un seuil, c'est le dépasser. La part de revenus non conformes n'est pas dans les rapports importés : le critère est dit « non mesuré », jamais réputé rempli.

**Exemple à la main.** Résultat 100, bénéfice par action 2 : 50 actions. Cours 10 : capitalisation 500. Dette 100 : 20 %. Liquidités 50 : 10 %. Seuils 30 % : conforme, revenus non mesurés. Dette 150 : 30 %, seuil atteint : non conforme. Revenus non conformes mesurés à 5 % : non conforme.

**Unité :** part. **Source :** AAOIFI, norme de charia n° 21 (titres financiers), seuils repris à titre pédagogique, hypothèse à valider par l'encadrant (décision de l'utilisateur du 07/11/2026). **Test :** `test_islamic_screening.py`, `test_islamic_balance.py`.

### F-EXT-11 — Le taux zéro-coupon de Vasicek

**Définition.** B(t) = (1 − e^(−a t)) / a. R∞ = b − σ² / (2 a²). R(t) = R∞ + (r − R∞) × B(t) / t + σ² / (4 a) × B(t)² / t. En t = 0 : R(0) = r.

**Exemple à la main.** σ = 0, a = 1, b = 5 %, r = 3 %, t = 1 : B(1) = 0,63212 ; R(1) = 5 % − 2 % × 0,63212 = 3,7358 %.

Prix d'une obligation au coupon de 5 %, à deux ans, sur une courbe plate à 5 % : 5 × e^(−0,05) + 105 × e^(−0,10) = 4,756 + 95,009 = 99,765.

**Unité :** taux annuel continu, et prix pour un nominal de 100. **Source :** O. Vasicek, « An Equilibrium Characterization of the Term Structure », *Journal of Financial Economics*, 1977. **Test :** `test_curve_lab.py`.

### F-EXT-12 — Le rapprochement de l'assistant

**Définition.** Mots utiles de la question Q et du terme T : sans accents, sans casse, sans mots vides, au singulier. Trouvés = |Q ∩ T|. Score = max(trouvés / |T|, trouvés / |Q|), plus 1 si le terme figure tel quel dans la question. Le meilleur score répond s'il atteint 0,6 ; à égalité, le terme qui a le plus de mots trouvés.

**Exemple à la main.** « Que veut dire Sharpe ? » : Q = {sharpe}. « Ratio de Sharpe » : T = {ratio, sharpe}. Trouvés = 1 ; score = max(1/2, 1/1) = 1 : réponse. « Le ratio d'endettement » : Q = {ratio, endettement} ; score = max(1/2, 1/2) = 0,5 : pas de réponse.

**Unité :** score sans unité. **Test :** `GlossaryAssistantTest`.

### F-EXT-13 — La calibration du GBM (test face à l'incertitude, EXT-35)

**Définition.** rₜ = ln(Pₜ / Pₜ₋₁), les rendements logarithmiques de clôture à clôture sur la période du backtest. m = moyenne(r), s = écart-type(r) (n − 1 au dénominateur). Dérive journalière μ = m + s² / 2 (correction d'Itô : le pas de `gbm_step` retire σ²/2). Volatilité journalière σ = s. Un chemin : chaque séance ouvre au cours de la veille et clôture à Pₜ₋₁ · exp((μ − σ²/2) + σ Z), Z ~ N(0, 1).

**Exemple à la main.** r = (0,01 ; −0,01 ; 0,02 ; 0) : m = 0,005 ; s² = (0,005² + 0,015² + 0,015² + 0,005²) / 3 = 0,0005 / 3 = 0,00016667 ; s = 0,012910 ; μ = 0,005 + 0,00008333 = 0,0050833.

**Unité :** par séance. **Source :** J. Hull, *Options, Futures, and Other Derivatives*, chapitre sur le mouvement brownien géométrique. **Test :** `tests/domain/backtest/test_uncertainty.py`.

### F-EXT-14 — La calibration de Merton à sauts

**Définition.** Une séance est un saut si |rₜ − m| > 3 s. λ = nombre de sauts / nombre de séances ; μJ et σJ : moyenne et écart-type des sauts (σJ = 0 s'il n'y en a qu'un). La diffusion est calibrée sur les autres séances : σ = leur écart-type, et μ = leur moyenne + σ²/2 + λκ, avec κ = exp(μJ + σJ²/2) − 1, retiré par `merton_step` : la moyenne des séances ordinaires est gardée, les sauts s'y ajoutent.

**Exemple à la main.** 100 séances de ±0,01 et une de −0,20 : s ≈ 0,022 ; |−0,20 − m| > 3 s : un saut. λ = 1/101 ; μJ = −0,20 ; σJ = 0 ; σ = écart-type des 100 séances ordinaires.

**Unité :** par séance. **Source :** R. C. Merton, « Option pricing when underlying stock returns are discontinuous », *Journal of Financial Economics*, 1976. **Test :** `test_uncertainty.py`.

### F-EXT-15 — Les sous-périodes (walk-forward)

**Définition.** Les N séances testées, à partir de la première séance f, sont coupées en 4 sous-périodes successives : bornes f + round(N × k / 4), k = 0 à 4. La stratégie y est rejouée telle quelle, avec ses séances d'amorçage d'avant, sans être réglée à nouveau ; chaque sous-période donne son rendement.

**Exemple à la main.** f = 10, 50 séances au total : N = 40, bornes 10, 20, 30, 40, 50.

**Unité :** séances. **Test :** `test_uncertainty.py`.

### F-EXT-16 — La probabilité de perte et la moyenne des 5 % pires

**Définition.** Sur les R rendements finaux de toutes les histoires (100 rééchantillonnées, 100 GBM, 100 Merton) : probabilité de perte = part des R < 0 ; moyenne des 5 % pires = moyenne des k plus petits, k = max(1, ⌈0,05 × nombre⌉).

**Exemple à la main.** R = (−0,10 ; 0,05 ; 0,20 ; −0,02) : probabilité 2/4 = 50 % ; k = 1 : −0,10. Pour 40 histoires de 0,01 à 0,40 : k = 2, moyenne (0,01 + 0,02)/2 = 0,015.

**Unité :** part, rendement. **Test :** `test_uncertainty.py`.

### F-EXT-17 — Le verdict « robuste » ou « fragile »

**Définition.** Quatre critères. (1) Probabilité de perte ≤ 40 %. (2) Au moins la moitié des sous-périodes gagnantes (F-EXT-15). (3) Rendement positif avec des frais deux fois plus élevés (fourchette, courtage et impact multipliés par 2, même modèle d'exécution). (4) Chaque réglage changé seul de ±25 %, dans ses bornes et à son pas, garde un rendement positif ; sans objet pour une stratégie sans réglage. **Robuste** si chaque critère applicable est rempli, **fragile** sinon, avec la liste des critères manqués.

**Exemple à la main.** Rendements (0,05 ; 0,10 ; −0,02 ; 0,08 ; 0,01) : 20 % ≤ 40 % ; sous-périodes (0,02 ; −0,01 ; 0,03 ; 0,01) : 3 sur 4 ; frais doublés : +4 % ; voisins (+3 % ; +1 %) : robuste. Sous-périodes (0,02 ; −0,01 ; −0,03 ; −0,01) et frais doublés −0,5 % : fragile (sous-périodes, frais doublés).

**Unité :** sans unité. **Source :** seuils choisis par l'équipe, à valider par l'encadrant (ADR-046). **Test :** `test_uncertainty.py`, `test_strategy_studies_integration.py`.

### F-EXT-19 — La note d'un devoir

**Définition.** Un devoir a $L$ leçons. Pour chacune, le meilleur essai du quiz rendu avant la date limite donne $q_i$ bonnes réponses sur $n_i$ ; une leçon sans essai compte zéro. La note est $20 \times \frac{1}{L}\sum_i q_i / n_i$, à une décimale, arrondie au plus proche (0,05 vers le haut). Aucun quiz rendu : pas de note (« non rendu »), et non zéro.

**Exemple à la main.** Deux leçons, un quiz à 4 sur 5, l'autre pas encore passé : $(16 + 0)/2 = 8{,}0$ sur 20.

**Unité :** points sur 20. **Source :** barème scolaire usuel, choisi dans l'ADR-112. **Test :** `HomeworkGradeTest`.

### F-EXT-18 — La classe en un coup d'œil (tableau de bord du formateur)

**Définition.** Pour $N$ apprenants suivis (comptes clients non supprimés), au moment $t$ :

- **actifs** : ceux dont la dernière activité (lecture, quiz, exercice) date de moins de 7 jours, $t - a_i \le 7\ \text{j}$ ;
- **progression moyenne d'un parcours** de $L$ leçons : parmi les $n$ apprenants qui ont lu au moins une de ses leçons, la moyenne de leur part de leçons validées (quiz réussi), $\bar p = \frac{1}{n}\sum_i v_i / L$ ; aucune valeur (et non 0) si $n = 0$ ;
- **en difficulté** : au moins 2 leçons dont le quiz a été tenté sans jamais être réussi ; les 5 plus en difficulté sont montrés, puis les plus récemment actifs.

**Exemple à la main.** Parcours Débutant de 4 leçons. Amira a validé 3 leçons, Brahim 1, Chiraz n'a rien lu : $\bar p = (3/4 + 1/4)/2 = 0{,}5$, soit 50 % sur 2 apprenants. Brahim a raté les quiz de 3 leçons : en difficulté. Amira, active la veille, compte parmi les actifs ; Brahim, actif il y a 14 jours, non.

**Unité :** un nombre d'apprenants ; une part entre 0 et 1, affichée en pourcentage. **Source :** seuils choisis pour le tableau de bord (7 jours, 2 quiz), notés dans l'ADR-087. **Test :** `ClassroomOverviewTest` (cet exemple), `ClassroomOverviewIntegrationTest`.

## Salle des jeux (F-GAM)

### F-GAM-01 — Un niveau réussi

**Définition.** Un niveau est réussi si la partie finit en gain, R > 0, et si sa perte maximale depuis le plus haut, D (F-RSK-06), ne dépasse pas la perte annoncée au départ, D ≤ D_max. R et D sont ceux du débriefing de la partie de scénario (FOR-05). Le niveau réussi ouvre le suivant, dans l'ordre ; le premier est toujours ouvert.

**Exemple à la main.** D_max = 15 %. R = +5 %, D = 4 % : réussi. R = +5 %, D = 18 % : manqué (contrainte dépassée). R = −1 %, D = 2 % : manqué (perte).

**Unité :** sans unité. **Source :** EXT-40. **Test :** `test_game_room.py`, `test_game_room_integration.py`.

### F-GAM-02 — Le score d'un niveau et le score cumulé

**Définition.** S = arrondi(1 000 · R + 100 · R / max(D ; 1 %) − 500 · D) pour un niveau réussi, 0 sinon. Le premier terme récompense le rendement, le deuxième le rendement par unité de perte (borné à 1 % de perte pour ne pas s'envoler), le troisième pénalise la perte maximale. Le score cumulé additionne le meilleur score de chaque niveau réussi : rejouer un niveau ne compte qu'une fois.

**Exemple à la main.** R = 0,05, D = 0,04 : 50 + 100 × 1,25 − 20 = 155. R = 0,10, D = 0,005 : 100 + 100 × 10 − 2,5 = 1 097,5, arrondi à 1 098. Meilleurs scores 155 et 40 : score cumulé 195.

**Unité :** points. **Source :** pondérations choisies par l'équipe, à valider par l'encadrant (ADR-047 D3). **Test :** `test_game_room.py`.

### F-GAM-03 — Le rapport de fin de niveau

**Définition.** Pour chaque phase : le mouvement le plus haut et le plus bas des actifs, et le rendement du portefeuille du joueur, V(dernière séance de la phase) / V(séance d'avant la phase) − 1. Puis le rendement final face à celui de l'investisseur passif. « Ce que vous auriez pu mieux faire » : la contrainte dépassée (si D > D_max) ; la phase où le portefeuille a le plus perdu ; la première phase où un actif a gagné au moins 2 % et au moins deux fois le portefeuille ; les frais (courtage + fourchette + impact) en part du capital. Sans rien de cela : « Rien à redire ».

**Exemple à la main.** Valeurs 100 000, 105 000, 110 000 puis 95 000, 88 000 ; phase 1 (séances 1 et 2) : 110 000 / 100 000 − 1 = +10 % ; phase 2 : 88 000 / 110 000 − 1 = −20 %, la pire. Actions +25 % en phase 1, plus de deux fois +10 % : occasion manquée. Frais 9 + 4,5 + 6,5 = 20 USD, soit 0,02 % de 100 000.

**Unité :** pourcentages et USD. **Source :** EXT-41. **Test :** `test_game_room.py`.

### F-GAM-04 — Le classement de la Salle des jeux

**Définition.** Score cumulé décroissant (F-GAM-02), puis nombre de niveaux réussis décroissant. Deux joueurs égaux sur les deux partagent le même rang, et le rang suivant est sauté (classement « olympique »). Une ligne par joueur, sous son nom d'affichage.

**Exemple à la main.** (1 500 ; 3), (900 ; 2), (900 ; 2), (120 ; 1) : rangs 1, 2, 2, 4. (900 ; 4) passe devant (900 ; 2).

**Unité :** rang. **Source :** EXT-40. **Test :** `GameRoomRankingTest`, `GameRoomLeaderboardIntegrationTest`.

### F-GAM-05 — Ce que projettent les modèles

**Définition.** Sur les seules séances déjà jouées d'un actif : GBM calibré (F-EXT-13), Merton calibré (F-EXT-14 ; sans saut observé, il se confond avec le GBM), et Ornstein-Uhlenbeck calibré par la régression X(t+1) = a + b · X(t) + e : b = cov(X(t), X(t+1)) / var(X(t)), a = moyenne(X(t+1)) − b · moyenne(X(t)), κ = −ln b, θ = a / (1 − b), σ = s · √(2κ / (1 − b²)), s l'écart-type des résidus ; sans objet si b n'est pas entre 0 et 1. Chaque modèle tire 500 chemins de 5 séances (graine : celle de la partie plus la séance jouée) : 5e, 50e et 95e centiles du cours final, et part des chemins qui finissent plus bas que le dernier cours.

**Exemple à la main.** X(0) = 20 et X(t+1) = 2 + 0,8 · X(t), sans bruit : b = 0,8, κ = −ln 0,8 = 0,2231, θ = 2 / 0,2 = 10, σ = 0 ; demi-vie de l'écart ln 2 / κ = 3,1 séances. Cours 100 × 1,01^t : b > 1, aucun retour à la moyenne.

**Unité :** cours de l'actif, probabilité. **Source :** modèles du moteur de marché (F-MKT-01 à F-MKT-03). **Test :** `test_game_tools.py`.

### F-GAM-06 — Ce que décident les stratégies

**Définition.** Les stratégies du module Stratégies, réglées pour une partie de 20 à 60 séances : moyennes mobiles de 3 et 8 séances, RSI sur 5 séances (30 et 70), momentum sur 5 séances, bandes de Bollinger sur 5 séances (2 écarts-types). Leur décision à la dernière clôture jouée vient du code même du backtest (`decide_at_close`), selon que le joueur détient l'actif : acheter, vendre, garder, rester à l'écart ; « attendre » tant que la plus longue période plus une séance n'est pas jouée.

**Exemple à la main.** 12 cours montant de 1 % par séance, sans position : la moyenne de 3 séances dépasse celle de 8, le momentum est positif (acheter) ; le RSI vaut 100, pas en survente, le cours n'est pas sous sa bande basse (rester à l'écart). 5 cours : il faut 9 séances pour les moyennes 3 et 8 (attendre).

**Unité :** décision. **Source :** EXT-39, F-STR. **Test :** `test_game_tools.py`.

### F-GAM-07 — Ce que choisit l'agent

**Définition.** Q-learning tabulaire. État : 4 · [P(t) > P(t − 1)] + 2 · [P(t) > moyenne des 3 derniers cours] + [investi]. Actions : liquidités (0) ou investi (1). Gain d'une séance : a · ln(P(t + 1) / P(t)) − c · [a ≠ position], avec c = (fourchette / 2 + courtage) / 10 000, le coût d'un achat ou d'une vente du modèle d'exécution (impact non compté). Mise à jour Q(s, a) ← Q(s, a) + α · (r + γ · max Q(s′, ·) − Q(s, a)), α = 0,1, γ = 0,95, exploration ε = 0,1 ; 400 histoires de 10 séances tirées d'un GBM calibré sur les séances jouées. Puis 200 autres histoires : rendement moyen de l'agent face à « rester investi ». L'agent choisit l'action de plus grande valeur Q dans l'état du moment.

**Exemple à la main.** Fourchette 10 pb, courtage 5 pb : c = 5 + 5 = 10 pb = 0,1 %. Cours +1 % par séance sans volatilité : être investi rapporte ln 1,01 = 0,995 % par séance, plus que le coût d'entrée de 0,1 % : l'agent apprend à être investi ; à −1 % par séance, il apprend les liquidités.

**Unité :** décision, valeur Q en rendement log. **Source :** Sutton et Barto, *Reinforcement Learning: An Introduction*, 2e éd., 2018, §6.5. **Test :** `test_game_tools.py`.

### F-GAM-08 — Durée choisie d'une partie : séances et rythme de l'horloge

- **Exigence :** EXT-153.
- **Définition :** une partie se joue en $m \in \{15, 20, 25, 30\}$ minutes. 15 minutes est la partie telle que le scénario l'écrit ($n_0$ séances). Pour un scénario fictif ou simulé : $n = \min\big(n_{max},\ \max(n_{min},\ \mathrm{arrondi}(n_0 \cdot m / 15))\big)$, avec $n_{min} = \max(10, \text{phases})$ et $n_{max} = \min(60, 30 \times \text{phases})$ ; chaque phase garde sa part de la durée et son mouvement total (`rescaled_phases`, EXT-49). Une crise réelle garde ses $n_0$ séances, celles qui ont eu lieu (règle d'or 19). L'horloge avance d'une séance toutes les $60\,m / n$ secondes.
- **Exemple calculé à la main :** deux phases de 5 séances ($n_0 = 10$). 30 minutes : $10 \times 30 / 15 = $ **20 séances**, 10 par phase. 25 minutes : $16{,}7 \to$ **17**. 40 séances en 30 minutes : une toutes les **45 s**.
- **Implémentation :** `market-engine app/domain/game_session.py` (`sessions_for`, `with_duration`, `seconds_per_session`), `services/game_room_service.py::start`
- **Test :** `test_game_session.py`, `test_a_longer_game_has_more_sessions_and_a_clock_that_ends_on_time`

### F-GAM-09 — Le niveau de départ donné par le test

**Définition.** Seize questions, quatre par bloc ; le bloc k vérifie les notions du chapitre k, de 1 à 4. Un bloc est validé avec 3 bonnes réponses sur 4 ; « Je ne sais pas » compte comme une réponse fausse. Départ de l'essai : 1 + le nombre de blocs validés sans interruption depuis le premier. Le départ du joueur est le meilleur de ses essais depuis sa dernière remise à zéro : le premier niveau activé de ce chapitre. Tous les niveaux jusqu'à lui sont ouverts, sans être réussis ni notés.

**Exemple à la main.** 4, 3, 2 et 4 bonnes réponses : blocs 1 et 2 validés, bloc 3 manqué, le bloc 4 ne compte pas ; départ au chapitre 3, niveau 8. Répondre au hasard à quatre questions de quatre choix valide un bloc avec une probabilité de 4 × 0,25³ × 0,75 + 0,25⁴ = 5,1 %.

**Unité :** un chapitre, de 1 à 5. **Source :** seuil choisi par l'équipe, à valider par l'encadrant (ADR-118 D2). **Test :** `test_placement.py`, `test_placement_integration.py`.

---

## Command Center (F-DSH)

Le tableau de bord d'un coup d'œil (EXT-243, partie B, ADR-110). Des règles écrites et testées, sans modèle appris ni IA générative : des mesures, jamais une recommandation d'investissement.

### F-DSH-01 — Importance d'un événement du Radar

- **Exigence :** EXT-243, B.4.
- **Définition :** un nombre entier, d'autant plus grand que l'événement mérite l'attention :
  - seuil d'un ordre ou d'une protection à l'écart $d$ (F-DSH-02) : $100 - 10 \times (100\,d)$, arrondi ; de 100 (seuil atteint) à 70 (à 3 %) ;
  - alertes de risque ouvertes : 85 ;
  - séance inhabituelle d'une position détenue : 80 ;
  - variation du jour $r$ : $40 + \min(\operatorname{arrondi}(2 \times 100\,|r|), 30)$, plus 10 si l'activité relative (F-MKT-22) atteint 2, plus 10 si l'actif est détenu ;
  - actualité d'une position détenue : 35, plus 10 si son ton n'est pas neutre, plus 10 (détenue) ;
  - publication de l'agenda : 30, plus 10 si elle tombe dans le jour qui vient, plus 5 dans la semaine.
- **Choix des cinq :** du plus au moins important ; à importance égale, le type (risque, anomalie, variation, actualité, agenda), puis le sujet. Deux d'un même type au plus ; s'il ne reste qu'eux, les mis de côté complètent.
- **Exemples calculés à la main :** HP Inc. $+11{,}49\,\%$, 3 fois son volume habituel, non détenue : $40 + 23 + 10 = 73$. Coca-Cola détenue, $-0{,}8\,\%$, volume non publié : $40 + 2 + 0 + 10 = 52$. Stop-loss à $2{,}1\,\%$ de son seuil : $100 - 21 = 79$. Publication demain : 40.
- **Implémentation :** `core-api commandcenter/domain/RadarRanking.java` · **Test :** `RadarRankingTest`.

### F-DSH-02 — Écart d'un seuil au dernier cours

- **Définition :** $d = |C - S| / C$, où $C$ est le dernier cours et $S$ le seuil (prix limite d'un ordre en attente, stop-loss ou prise de bénéfice d'une position) ; aucun écart si $C \leq 0$. Le seuil entre au Radar si $d \leq 3\,\%$ (EXT-243, B.4). Calcul en `BigDecimal`, précision décimale 64.
- **Exemple calculé à la main :** stop-loss à 294,71 USD, dernier cours 301,04 USD : $6{,}33 / 301{,}04 = 2{,}10\,\%$ → au Radar. Prise de bénéfice à 102,50 pour un cours de 100 : $2{,}5\,\%$.
- **Implémentation :** `TriggerProximity.java` · **Test :** `TriggerProximityTest`.

### F-DSH-03 — Ordre de « Votre prochaine étape »

- **Définition :** la leçon à reprendre (la première non validée du premier parcours, par niveau, qui n'est pas fini ; ses leçons toutes validées, son évaluation), puis le concours en cours (inscrit et en cours, sinon inscrit et à venir), puis, dans cet ordre : analyser un instrument (la plus grande position au dernier cours, sinon le S&P 500), comparer des stratégies, lancer un stress test, explorer la répartition, relire une analyse IA. L'écran garde les cinq premières que le rôle peut ouvrir.
- **Exemple :** une leçon en cours, un concours en cours et 7 positions sur 4 classes d'actifs → leçon, concours, analyser un instrument, comparer des stratégies, lancer un stress test.
- **Implémentation :** `NextStepPlan.java`, `NextLessonRule.java`, `next-step-text.ts` · **Test :** `NextStepPlanTest`, `NextLessonRuleTest`, `next-step-text.test.ts`.
