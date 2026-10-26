# Formules financières et actuarielles — Floorlight

> Une fiche par formule utilisée dans le code (CLAUDE.md §9, règle d'or 5). Une formule n'est « faite » que si sa fiche existe **et** si un test reproduit l'exemple calculé à la main de la fiche.
>
> Aucune formule pour l'instant : les fiches arrivent avec les phases 3 (marché), 4 (trading et risque), 5 (backtesting), 6 (options), 7 (IA), 8 (stress testing) et 9 (actuariat).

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
| — | *(aucune fiche pour l'instant)* | | | | |

---

## Marché (F-MKT)

*Prévu en Phase 3 : GBM, Merton à sauts, Ornstein-Uhlenbeck / Vasicek, Nelson-Siegel, décomposition de Cholesky, SMA, EMA, RSI, MACD, Bollinger, ATR.*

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
