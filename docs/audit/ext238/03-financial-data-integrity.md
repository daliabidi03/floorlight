# 03 — Intégrité financière et traçabilité des données

Audit EXT-238 · commit `732163e6` · plateforme en service, mode du moteur **Réel différé** pendant les mesures · 24/11/2026.

**Méthode.** Chaque donnée a été lue deux fois : dans le **code** (fournisseur, formule) et dans la **réponse réelle de l'API** (champ de source, horodatage, devise), par le gateway, avec un compte de démonstration. Chaque calcul a été **refait à la main par un script indépendant** (`recompute_portfolio.py`, `recompute_risk.py`, `recompute_backtest.py`) qui réécrit les formules d'après `docs/formules.md` sans réutiliser le code de Floorlight. Scripts et réponses brutes : `09-test-evidence.md` § 3.

**Limite à connaître.** Le contrôle « par un auditeur indépendant » demandé (§ 0.2 de la mission) n'a pas pu être confié à un sous-agent : les trois sous-agents de la session avaient déjà servi à EXT-236-R2 (règle d'or 8). Les recalculs sont donc ceux de l'auteur du code, mais faits par des scripts écrits à part, sur les valeurs servies, et rejouables (`09-test-evidence.md` § 6).

## 1. P0 en tête : des exécutions faites à des prix de rejeu, comptées comme réelles (AUD-01)

**Ce qu'on voit.** Dans le portefeuille d'exemple du trader de démonstration (`6aeea4e3…`, devise USD, mode affiché « Réel différé ») :

| Exécution (UTC) | Ordre | Prix | Prix de référence enregistré | Source de prix enregistrée | Ce que dit la transaction |
|---|---|---|---|---|---|
| 08/11 18:18:33 | achat au marché de 15 AAPL | 342,46 USD | 342,37 | *(vide)* | `exchangeRateSource: REAL_DELAYED` |
| 08/11 19:41:47,5 | achat à cours limité de 10 JPM (posé par le seed à 18:18) | **208,75 USD** | 208,69 | *(vide)* | `REAL_DELAYED` |
| 08/11 19:41:48,5 | vente stop de 15 AAPL (posée par le seed à 18:18) | **221,49 USD** | 221,55 | *(vide)* | `REAL_DELAYED` |

AAPL perd 35 % en 83 minutes un dimanche, puis revaut 349,08 USD le 24/11 ; JPM « gagne » +51,5 % (coût 2 089,59, cours 316,66). Les prix de référence enregistrés pour ces deux exécutions, **221,55 et 208,69, sont exactement les clôtures d'AAPL et de JPM du 03/07/2024** dans l'historique que sert l'API (`GET /market/instruments/{s}/candles`) : le moteur rejouait cette séance-là.

À l'écran (capture du 24/11) : le titre du portefeuille porte « Simulé » (comme tout portefeuille : argent virtuel) et « Exemple » ; mais le bloc **Performance** porte « Réel différé », et la vente AAPL à 221,49 USD est la **première ligne** de l'historique du trader, sans aucune mention de rejeu.

**Pourquoi.** Le journal d'audit (lecture seule) montre, à la même seconde, un parcours de test de l'administrateur qui change le mode **global** du moteur :

```
2026-11-08 19:41:43.96Z  SIMULATION_SETTINGS_CHANGED  REAL_DELAYED → HISTORICAL_REPLAY
2026-11-08 19:41:47.95Z  SIMULATION_SETTINGS_CHANGED  HISTORICAL_REPLAY → SIMULATED
2026-11-08 19:41:52.19Z  SIMULATION_SETTINGS_CHANGED  SIMULATED → REAL_DELAYED
```

Pendant ces 8 secondes, les ordres en attente (à cours limité et stop) des **six** portefeuilles d'exemple (comptes de démonstration nommés, dont trader, administrateur et débutant) se sont exécutés aux prix du rejeu : 6 × JPM à 208,75, 6 × AAPL à 221,49.

**Ampleur.** En croisant la chronologie des 547 changements de mode avec les 8 527 exécutions : **145 exécutions encore en base ont eu lieu hors du mode réel** (18 en rejeu, 127 en simulé) : 12 sur les six comptes de démonstration nommés (trader, administrateur, débutant, trois concurrents), 115 sur les 200 clients synthétiques, 18 sur des comptes de test supprimés depuis. **Aucune ne porte de source** : la colonne `price_source` des exécutions n'existe que depuis la migration V94 (18/11) et elle est vide pour 6 968 exécutions sur 8 527 (82 %). Surtout, **l'API ne l'expose pas** : `GET /api/v1/executions` rend prix, montant et commission, mais ni la source du prix, ni le prix de référence, ni les coûts de fourchette et d'impact que la base garde (AUD-04).

**Pourquoi c'est P0.** Le calcul est juste (voir § 3) ; ce sont ses **entrées** qui sont fausses au regard de la provenance affichée : un P&L réalisé de −1 823,01 USD et un gain latent de +51,5 % sont présentés dans un portefeuille « Réel différé » alors qu'ils viennent du rejeu de la séance du 03/07/2024. C'est exactement ce que la règle d'or 19 interdit (une valeur sans catégorie, ou dans la mauvaise). Ces portefeuilles sont ceux des comptes de démonstration.

**Recommandation** (non appliquée, mission d'audit) : (1) enregistrer et exposer la source et le mode de chaque exécution, et les afficher dans l'historique ; (2) ne pas déclencher les ordres en attente et protections d'un portefeuille « réel » pendant un rejeu ou une simulation, ou marquer le portefeuille « mixte » ; (3) faire tourner les parcours qui changent le mode sur des comptes de test sans ordre en attente, ou sur une pile dédiée ; (4) recréer les portefeuilles d'exemple (correction de données : **autorisation distincte requise**).

## 2. Provenance par famille de données

Statut : **R** réel (fournisseur nommé, horodaté), **D** différé, **O** officiel, **C** calculé à partir d'une donnée officielle ou réelle, **S** simulé ou synthétique, **M** modélisé (calcul pédagogique autour d'un prix réel). « Traçable » = la réponse de l'API donne la source et la date, et le code le confirme.

| Donnée | Endpoint d'origine | Fournisseur (code) | Horodatage dans la réponse | Devise | Statut | Traçable |
|---|---|---|---|---|---|---|
| Cotation affichée (Marchés, fiche, Trader, portefeuilles) | `GET /api/v1/quotes` (core-api, cache alimenté par Redis) | Yahoo Finance (`YahooChartProvider`, `YahooSparkProvider`) ; BCT pour le dinar | `quotedAt` (fournisseur), `generatedAt`, `feedInterruptedSince` ; `source` par cotation | celle de l'instrument | D (`REAL_DELAYED`) | Oui |
| Délai de la place | `GET /api/v1/market/instruments/{s}` | catalogue | `quoteDelayMinutes` (KO : non publié ; AAPL : 0 ; or : 30) | — | métadonnée | Oui ; « temps réel » si 0 (AUD-24) |
| Prix d'une obligation | même cotation | courbe officielle (Trésor US) + Nelson-Siegel | `quotedAt` 23/11 00:00 | USD | C (`COMPUTED_FROM_CURVE`) | Oui ; bougies mal datées (AUD-05) |
| Historique (bougies) | `GET /api/v1/market/instruments/{s}/candles` | Yahoo (journalier) jusqu'au 02-03/11, puis bougies construites en direct | `time` et `source` **par bougie** | instrument | R puis D | Oui |
| Volume | même réponse | idem | idem | — | D | Source oui, **valeur fausse depuis le 03/11** (AUD-03) |
| Variation, variation sur période | `quotes` (`change`, `changeRatio`), `overview/*` | calculée (F-MKT-10, F-MKT-19) | idem | — | C | Oui |
| Volume relatif (Marchés) | `GET /api/v1/market/overview/movers` | calculé (F-MKT-22) | `measuredAt` | — | C | **Faux** : 10 à 19× pour la plupart des titres (AUD-03) |
| Fondamentaux | `GET /api/v1/market/instruments/{s}/fundamentals` | SEC EDGAR (`filingUrl` sec.gov, exercice clos au 31/12/2025) ; prix pour les ratios : Réel différé daté | `periodEnd`, `price.at` | USD | O + C | Oui |
| Actualités | `GET /api/v1/market/news` | flux RSS nommés (ex. African Manager), titre, lien et extrait seulement | `publishedAt`, `retrievedAt`, licence | — | R | Oui |
| Sentiment | `GET /api/v1/ai/sentiment/instruments/{s}` | modèle (FinBERT) sur les titres | `publishedAt` des titres | — | C | Oui (avertissement « Simulation éducative ») |
| Indicateurs macroéconomiques | `GET /api/v1/market/macro-indicators` | NY Fed, BCT… | `period`, `periodEnd` | — | O | Oui ; `sourceUpdatedOn` vide pour la NY Fed |
| Calendrier économique | `GET /api/v1/market/economic-calendar` | BEA (domaine public), BLS | `startsAt`, `retrievedAt` | — | O | Oui |
| Taux sans risque (Sharpe, Sortino) | dans `GET /api/v1/portfolios/{id}/risk` | NY Fed, EFFR | `riskFreeRatePeriod` 2026-11, lu le 24/11 06:49 UTC | USD | O | Oui (3,875 %) |
| Taux de change des conversions | dans les transactions (`exchangeRate`, `exchangeRateSource`, `exchangeRateAt`) | Yahoo, BCT | oui | — | D | Oui, mais `REAL_DELAYED` écrit même pendant un rejeu (AUD-01) |
| Prix de référence du catalogue | `GET /api/v1/market/instruments/{s}` (`referencePrice`) | Yahoo, dernier cours du 27/10/2026 | `asOf` | instrument | R (figé) | Oui (écrans d'administration seulement) |
| Carnet d'ordres de la fiche | `GET /api/v1/market/instruments/{s}/order-book` | modèle d'exécution (F-TRD-14) autour du dernier cours réel | `quotedAt`, minutes `source` | instrument | M (`isSimulated: true`) | Oui |
| Valorisation d'un portefeuille | `GET /api/v1/portfolios/{id}` | calculée par core-api (F-TRD-02) | `isValuationComplete` | devise du portefeuille | C | Oui |
| Prix d'une exécution | `GET /api/v1/executions`, transactions | modèle d'exécution unique (F-TRD-04 à -07) | `executedAt` | instrument | C sur prix réel… ou de rejeu | **Non** : source du prix absente de l'API (AUD-01, AUD-04) |
| Frais et coûts d'exécution | idem ; `trades` des backtests | `libs/execution-model` | — | instrument / portefeuille | C | Partiellement : commission exposée ; fourchette et impact seulement dans les backtests |
| Backtest | `GET /api/v1/market/backtests/{id}` | historique Yahoo, modèle d'exécution v1.0.0, paramètres v1 | `sources`, `isSynthetic`, `createdAt` | instrument | C | Oui |
| Prédiction de tendance | `GET /api/v1/ai/predictions/{s}` | modèle v116, MLflow `a9e08c73…`, entraîné le 24/11 03:37 UTC | `computedAt`, `trainedAt`, `dataSources` | instrument | C | Oui |
| Données des stress tests | `GET /api/v1/risk-lab/banks…` | rapports publiés (EBA, Banque d'Angleterre, BCT, banques) | `origin`, `solvencyOrigin` (dont 3 ESTIMATED), `baseYear` 2024, `sourceUrl` (14/14) | devise de la banque | O / C (estimé étiqueté) | Oui (§ 6) |
| Données actuarielles | `GET /api/v1/risk-lab/actuarial/dataset` | freMTPL2 (CASdatasets, copie OpenML, CC0) | `retrievedOn` 31/10/2026, licence | EUR | R | Oui (§ 6) |
| Salle des jeux, scénarios de l'Académie | `market/game-room`, `market/scenario-runs` | mondes inventés ou crises rejouées | `source` | — | S (étiqueté) | Oui |

Bilan : **24 familles** examinées ; **19 traçables et justes** ; **2 traçables mais fausses** (volume, volume relatif : AUD-03) ; **1 non traçable** (prix d'une exécution : AUD-01, AUD-04) ; **1 traçable partiellement** (coûts d'exécution) ; **1 traçable avec une date décalée** (bougies d'obligation : AUD-05). Données bancaires et actuarielles : § 6.

## 3. Calculs refaits à la main

### 3.1 Portefeuille d'exemple du trader (API du 24/11, 09:00 environ)

Script `recompute_portfolio.py` (F-TRD-02, F-TRD-10, F-TRD-11, F-PRF-02) : **42 grandeurs, 42 conformes**.

| Grandeur | Affichée | Recalculée | Écart |
|---|---|---|---|
| Valeur investie Σ q × cours × taux | 36 616,78 USD | 36 616,78 | 0 |
| Valeur totale (liquidités 61 638,12 + investi) | 98 254,90 USD | 98 254,90 | 0 |
| Gain depuis le début (V − 100 000) | −1 745,10 USD | −1 745,10 | 0 |
| P&L latent Σ (v − C) | +94,45 USD | +94,45 | 0 |
| P&L réalisé (positions ouvertes et fermées) | −1 839,55 USD | −6,48 − 1 823,01 − 10,06 = −1 839,55 | 0 |
| P&L latent de MC (4 × 388,80 EUR × 1,0903) | −128,61 USD ; −7,0501 % | −128,61 ; −7,0501 % | 0 |
| Parts par classe (liquidités, actions, devises, obligations, matières premières) | 62,73 / 17,59 / 11,10 / 4,90 / 3,68 % | identiques à 10⁻⁴ | 0 |
| Rendement 1 jour, 1 semaine, depuis l'ouverture (F-PRF-02) | −0,0194 % ; −0,9304 % ; −1,7451 % | identiques à 10⁻⁷ | 0 |

Le calcul est juste ; ses entrées en partie fausses (§ 1).

### 3.2 Risque du même portefeuille (`GET /portfolios/{id}/risk`)

Script `recompute_risk.py` : simulation historique du portefeuille d'aujourd'hui sur les bougies servies par l'API (F-RSK-01), puis F-RSK-02, -03, -05, -06. **Tout est conforme (écart < 10⁻⁶).**

| Mesure (95 %, 1 jour) | Affichée | Recalculée |
|---|---|---|
| Fenêtre, nombre de rendements | 06/11/2025 → 19/11/2026, 252 | identique |
| Rendement de la période | 1,3993 % | 1,3993 % |
| Volatilité annualisée (n − 1, √252) | 2,8076 % | 2,8076 % |
| VaR historique | 0,2710 % = 266,31 USD | 0,2710 % = 266,31 USD |
| ES historique | 0,3700 % | 0,3700 % |
| VaR / ES paramétriques | 0,2852 % / 0,3591 % | 0,2852 % / 0,3591 % |
| Drawdown maximal | 2,4277 % | 2,4277 % |
| Sharpe / Sortino (r_f = 3,875 %, NY Fed) | −0,8712 / −1,1856 | −0,8712 / −1,1856 |

Un point de date : la fenêtre s'arrête au **19/11** alors que l'audit a lieu le 24/11, parce que l'obligation UST-2031 n'a pas de bougie les vendredis 13 et 20/11 mais en a les dimanches 15 et 22/11 (AUD-05) ; la dernière séance commune à tous les instruments est donc le 19/11.

### 3.3 Frais et coûts d'exécution

| Exécution | Calcul | Affiché |
|---|---|---|
| Commission AAPL (actions, 10 pb) | 5 136,90 × 0,0010 = 5,1369 | 5,1369 ✓ |
| Commission UST-2031 (obligations, 5 pb) | 4 834 × 0,0005 = 2,417 | 2,417 ✓ |
| Commission or (5 pb) | 4 076 × 0,0005 = 2,038 | 2,038 ✓ |
| Commission EURUSD (devises, 0 pb) | 0 | 0 ✓ |
| Coût de fourchette AAPL (5 pb, demi-fourchette) | 342,37 × 0,00025 × 15 = 1,2839 | 1,2839 ✓ |

### 3.4 Backtest d'exemple du trader (KO, 04/11/2024 → 03/11/2026, quatre stratégies)

Script `recompute_backtest.py` à partir des courbes de valeur et des exécutions renvoyées : rendement total, volatilité, Sharpe (r_f = 0, ADR-021 D4), drawdown maximal, frais (Σ commissions), coûts (Σ fourchette + impact), nombre de séances et d'ordres **conformes pour les quatre stratégies**. Le rendement annualisé diffère de 0,05 point : le code (`backtest/metrics.py`) place le capital comme valeur de départ, avant la première clôture, d'où 501 rendements dont un nul ; la fiche F-STR-02 dit seulement « n séances » (AUD-19, documentation). Ce backtest date du 08/11 : les mesures d'EXT-237 (taux de réussite, facteur de profit) y sont « Non calculé pour ce backtest ».

## 4. Cohérence entre les pages

- **Un seul cache de cotations** (Redis → core-api) sert Marchés, la fiche, le Trader, le tableau de bord et les portefeuilles : un même symbole a le même prix partout par construction. Le 24/11 à 09:10 : KO 95,88 ; AAPL 349,08 ; or 3 620,4 ; EURUSD 1,0909 ; UST-2031 96,261.
- **Solde d'un portefeuille** : liste des portefeuilles, fiche, répartition, performance (dernier point) et transactions (`cashAfter` de la dernière ligne) donnent les mêmes 98 254,90 USD et 61 638,12 USD de liquidités. Le parcours réel `site-audit.spec.ts` « mêmes chiffres partout » le vérifie à chaque série (résultat : `09-test-evidence.md`).
- **Périodes** : portefeuille et indice sont comparés sur les mêmes jours ; le rendement « depuis l'ouverture » du portefeuille part du capital initial (frais du premier jour compris), celui de l'indice de son premier point (F-PRF-02 et F-PRF-03, choix documenté). Le 24/11 avant l'ouverture de New York, le rendement 1 jour de l'indice vaut 0,00 % faute de clôture du jour (AUD-23, à lire comme « pas encore de cours »).
- **Ordres, exécutions, positions** : les 13 exécutions du portefeuille d'exemple se retrouvent une à une dans le journal (24 lignes : capital, achats, ventes, frais) et dans les positions ouvertes et fermées.

## 5. Intelligence artificielle

| Point | Constat (prédiction de KO, 24/11) | Statut |
|---|---|---|
| Version et date | modèle v116, ARIMA(1,0,0), actif, entraîné le 24/11 à 03:37 UTC, run MLflow `a9e08c73…`, graine 20261103 | Conforme |
| Données | Yahoo Finance, 16/11/2021 → 23/11/2026, `hasSyntheticDays: false` | Conforme |
| Séparation apprentissage / test | test walk-forward du 07/02/2023 au 16/11/2026, 885 prédictions hors échantillon | Conforme |
| Comparaison à une référence | 5 modèles : référence naïve, ARIMA, XGBoost, XGBoost avec sentiment, LSTM ; **aucun ne bat la référence** (MAE 0,01771 contre 0,01770 ; bonne direction 48-49 %) | Conforme : l'écran le dit (« ARIMA(1,0,0) ne fait pas mieux que la référence naïve… Lisez cette prévision comme un exercice. ») |
| Incertitude | intervalle annoncé à 80 % ; **couverture mesurée en test : 68,6 %** | AUD-18 : intervalle trop étroit, à nommer par son niveau mesuré |
| Explications | contributions (SHAP) et poids LIME renvoyés (`explanation.contributions`, `limeWeights`) | Conforme ; fiches `shap-value` et `lime` du glossaire incomplètes (AUD-09) |
| Avertissement | « Simulation éducative — pas un conseil en investissement. » dans chaque réponse | Conforme |
| L'IA décide-t-elle ? | L'agent de trading (RL) n'agit que dans ses runs d'entraînement et d'évaluation ; aucun ordre réel n'est passé par l'IA sur un portefeuille ; les recommandations sont des suggestions que la personne applique elle-même (aperçu de rééquilibrage, puis action) | Conforme à la règle « l'IA est consultative » |

## 6. Données bancaires (stress tests) et actuarielles

Lues le 24/11 à 10:05 par l'API (compte analyste), après la série réelle.

| Donnée | Constat | Statut |
|---|---|---|
| Panel des banques (`GET /api/v1/risk-lab/banks`) | 14 banques : 11 conventionnelles, 3 islamiques ; bilans de fin 2024 ; **chacune avec le lien du document source** (`sourceUrl`) ; origine des chiffres : 13 « publié » (REPORTED), 1 « calculé sur des chiffres publiés » (COMPUTED) ; ratio de solvabilité de départ : 10 publiés, 1 calculé, **3 estimés** (non publiés, étiquetés `ESTIMATED`) | Traçable ; les trois estimations sont nommées comme telles (règle d'or 19 : estimée, mais pas « en silence ») |
| Résultats des superviseurs (`GET /api/v1/risk-lab/supervisory-results`) | réponse avec sa liste de sources | Traçable |
| Jeu actuariel (`GET /api/v1/risk-lab/actuarial/dataset`) | freMTPL2 (C. Dutang et A. Charpentier, CASdatasets 2018, copie OpenML d41214), licence « CC0 selon OpenML ; paquet d'origine sous GPL », lu le 31/10/2026, EUR ; échantillon de 100 000 contrats sur 678 013 | Traçable, réel |
| Chiffres du jeu, recalculés | fréquence = 4 007 sinistres / 52 703,06 années d'exposition = **0,07603** (API : 0,076030) ; coût moyen = 7 849 049,83 / 4 007 = **1 958,83 EUR** (API : 1 958,83) ; prime pure = 7 849 049,83 / 52 703,06 = **148,93 EUR** (API : 148,93) | Conforme |

Bilan du § 2 complété : les deux familles bancaire et actuarielle sont **traçables et justes** ; d'où **19 familles traçables et justes sur 24**.

## 7. Anomalies de ce document

| ID | Priorité | Titre |
|---|---|---|
| AUD-01 | P0 | Exécutions au prix d'un rejeu ou de la simulation, comptées dans des portefeuilles « Réel différé » |
| AUD-03 | P1 | Volumes des bougies réelles gonflés ; volume relatif faux sur Marchés |
| AUD-04 | P2 | Provenance des exécutions absente de l'API et vide avant le 18/11 |
| AUD-05 | P2 | Bougies de l'obligation datées le dimanche ; fenêtre de risque en retard |
| AUD-16 | P3 | Montants en notation scientifique dans l'API |
| AUD-18 | P3 | Intervalle de prédiction « 80 % » qui couvre 69 % en test |
| AUD-19 | P3 | Convention d'annualisation du backtest non écrite |
| AUD-23 | P3 | Rendement 1 jour de l'indice à 0,00 % avant l'ouverture |
| AUD-24 | P3 | « Temps réel » affiché pour un délai Yahoo de 0 min, alors que Floorlight interroge par intervalles (Suspecté) |
