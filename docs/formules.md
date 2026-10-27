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

Copier ce bloc pour chaque nouvelle formule. Identifiant : `F-<DOMAINE>-<NN>` (domaines : `MKT` marché, `TRD` trading, `RSK` risque, `STR` stratégies, `OPT` options, `AI` IA, `ST` stress testing, `ACT` actuariat).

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
| F-MKT-04 | Courbe de Nelson-Siegel et son ajustement | UI-06, EXT-06 | `price_models.py::nelson_siegel_yield`, `fit_nelson_siegel` | `TestNelsonSiegel` | ✅ |
| F-MKT-05 | Chocs corrélés par Cholesky | UI-06, ADM-06 | `price_models.py::cholesky_factor`, `correlation_defaults.py` | `TestCholesky`, `TestDefaultCorrelations` | ✅ |
| F-MKT-06 | Prix d'une obligation à taux fixe | UI-06, ANA-02 | `bond_pricing.py::clean_price` | `test_bond_pricing.py` | ✅ |
| F-MKT-07 | Temps de séance (annualisation) | UI-06 | `trading_session.py::trading_seconds_per_year` | `test_trading_session.py::test_trading_seconds_per_year_follows_the_length_of_a_session` | ✅ |
| F-MKT-08 | Volume d'un tick | UI-06 | `quote.py::tick_volume` | `TestQuotes::test_tick_volume_is_the_share_of_the_average_daily_volume` | ✅ |
| F-MKT-09 | Arrondi au pas de cotation | UI-06, TRD-02 | `quote.py::round_to_tick` | `TestQuotes::test_prices_are_rounded_to_the_tick_half_to_even` | ✅ |
| F-MKT-10 | Variation depuis la clôture précédente | UI-06 | `core-api market/domain/Quote.java#changeRatio` | `QuoteTest#theChangeIsMeasuredFromThePreviousClose` | ✅ |

---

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
- **Implémentation :** `services/market-engine/app/domain/price_models.py::gbm_step`
- **Test :** `tests/domain/test_price_models.py::TestGeometricBrownianMotion`
- **Affichage :** prix en direct (badge « Simulé »).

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
- **Variables :** $\beta_0$ niveau (taux long), $\beta_1$ pente, $\beta_2$ courbure, $\tau$ échelle (années).
- **Hypothèses et limites :** 4 paramètres : écart de l'ordre de 10 points de base sur les courbes réelles du 26-27/10/2026. Les taux au pair du Trésor américain sont utilisés comme taux zéro (approximation, ADR-007 D5).
- **Source :** C. Nelson, A. Siegel, « Parsimonious Modeling of Yield Curves », *Journal of Business* 60(4), 1987, p. 473-489 ; F. Diebold, C. Li, « Forecasting the term structure of government bond yields », *Journal of Econometrics* 130, 2006 (facteurs dynamiques).
- **Exemple calculé à la main :** $\beta_0 = 5\,\%$, $\beta_1 = -2\,\%$, $\beta_2 = 1\,\%$, $\tau = 2$, $m = 2$ : $(1 - e^{-1})/1 = 0{,}632\,121$ ; $0{,}05 - 0{,}02 \cdot 0{,}632\,121 + 0{,}01 \cdot (0{,}632\,121 - 0{,}367\,879) = $ **0,040 000**. Ajustement : des taux générés avec (4,5 % ; −1,5 % ; 2 % ; 1,5) sont retrouvés à $10^{-6}$ près.
- **Implémentation :** `price_models.py::nelson_siegel_yield`, `fit_nelson_siegel`
- **Test :** `test_price_models.py::TestNelsonSiegel`

### F-MKT-05 — Chocs corrélés par Cholesky

- **Exigences :** UI-06, ADM-06 (corrélations entre actifs).
- **Définition :** si $R$ est la matrice de corrélation (symétrique, diagonale de 1, définie positive), $R = L L^\top$ avec $L$ triangulaire inférieure, et

  $$ Z = L\,\varepsilon, \quad \varepsilon \sim \mathcal{N}(0, I) \;\Rightarrow\; \operatorname{Corr}(Z) = R $$

  Une matrice incohérente est **rétrécie** vers l'indépendance, $R' = (1 - a)\,R + a\,I$, avec $a$ augmenté par pas de 5 % jusqu'à ce qu'elle soit définie positive (les signes sont conservés).
- **Hypothèses et limites :** corrélations constantes. Les corrélations par défaut sont des ordres de grandeur pédagogiques (ADR-007 D5) ; elles seront estimées sur l'historique en tranche 3.
- **Source :** Glasserman, 2003, §2.3.3 ; O. Ledoit, M. Wolf, « A well-conditioned estimator for large-dimensional covariance matrices », *Journal of Multivariate Analysis* 88, 2004 (idée du rétrécissement).
- **Exemple calculé à la main :** $R = \begin{pmatrix}1 & 0{,}5\\ 0{,}5 & 1\end{pmatrix}$ ⇒ $L = \begin{pmatrix}1 & 0\\ 0{,}5 & \sqrt{0{,}75}\end{pmatrix}$ ; $L \cdot (1, 1)^\top = (1 ;\; 0{,}5 + 0{,}866\,025) = $ **(1 ; 1,366 025)**. Sur 50 000 tirages, la corrélation empirique retrouve la cible à 0,02 près.
- **Implémentation :** `price_models.py::cholesky_factor`, `correlated_shocks` ; `correlation_defaults.py::default_correlation`, `shrink_until_positive_definite`
- **Test :** `test_price_models.py::TestCholesky`, `test_market_simulator.py::TestDefaultCorrelations`

### F-MKT-06 — Prix d'une obligation à taux fixe

- **Exigences :** UI-06 (cotation des obligations), ANA-02 (rendement, tranche 5).
- **Définition :** pour un nominal de 100, coupons $C = 100 \cdot c / f$ payés $f$ fois par an, flux $F_i$ aux dates $t_i$ (années, ACT/365 fixe) :

  $$ P_{\text{plein}} = \sum_i F_i \, e^{-(y(t_i) + s)\,t_i}, \qquad \text{CC} = C \cdot \frac{\text{jours écoulés}}{\text{jours de la période}}, \qquad P_{\text{coté}} = P_{\text{plein}} - \text{CC} $$

- **Variables :** $y(t)$ taux zéro de la courbe (F-MKT-04), $s$ écart de crédit de l'émetteur (points de base), CC coupon couru (ACT/ACT).
- **Hypothèses et limites :** actualisation continue ; conventions simplifiées (pas de jours ouvrés ni de règlement à J+1).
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

## Trading (F-TRD)

*Prévu en Phase 4 : modèle d'exécution (spread, frais, slippage, exécution partielle), prix moyen pondéré, P&L réalisé et latent, conversion de devises.*

## Risque (F-RSK)

*Prévu en Phase 4 : volatilité, VaR historique / paramétrique / Monte Carlo, CVaR, bêta, Sharpe, Sortino, max drawdown, HHI, corrélation, duration, sensibilité, score du feu de risque.*

## Stratégies et backtesting (F-STR)

*Prévu en Phase 5 : métriques de backtest, règles des stratégies de la bibliothèque.*

## Options (F-OPT)

*Prévu en Phase 6 : Black-Scholes, gain / perte des stratégies (call couvert, straddle, spreads), ratio de couverture, trading de paires.*

## IA (F-AI)

*Prévu en Phase 7 : métriques de prédiction, Markowitz, parité de risque, récompense ajustée au risque de l'agent, z-score d'anomalie, agrégation du sentiment.*

## Stress testing (F-ST)

*Prévu en Phase 8 : mécanismes M1 à M7 de l'ADR-003, ratios bancaires, pertes de crédit, score de résilience, zones de vulnérabilité.*

## Actuariat (F-ACT)

*Prévu en Phase 9 : prime pure, prime commerciale, GLM Poisson / Gamma / Tweedie, Gini et courbe de Lorenz, Chain-Ladder, Mack, Bornhuetter-Ferguson, IBNR, probabilité de ruine.*
