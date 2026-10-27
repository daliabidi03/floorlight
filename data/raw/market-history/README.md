# Historique de marché réel (ANA-03)

Fichiers bruts téléchargés par `task data:download`, puis importés par `task data:import` (plateforme démarrée). **Ils ne sont jamais versionnés** (`.gitignore`) : chaque poste les télécharge lui-même. Décision : [ADR-007 D9](../../../docs/decisions/ADR-007-marches-et-donnees.md).

Sans ces fichiers, la plateforme fonctionne avec un **historique synthétique** de 5 ans, affiché « Synthétique » à l'écran (règle d'or 6).

## Contenu

| Fichier | Source | Contenu | Licence / conditions |
|---|---|---|---|
| `yahoo/<SYMBOLE>.json` | Yahoo Finance, graphique journalier (`query1.finance.yahoo.com/v8/finance/chart`) | ouverture, plus haut, plus bas, clôture, volume de chaque journée depuis le 01/01/2007 : 6 actions, 5 matières premières (contrats à terme continus), 5 paires de devises | conditions d'utilisation de Yahoo : **usage personnel et pédagogique** ; données gardées sur le poste, jamais redistribuées |
| `us-treasury/par-yields-<ANNÉE>.csv` | U.S. Department of the Treasury, *Daily Treasury Par Yield Curve Rates* | taux au pair quotidiens, de 1 mois à 30 ans, en % | **domaine public** (œuvre du gouvernement fédéral des États-Unis) |
| `ecb/aaa-spot-rates.csv` | Banque centrale européenne, courbe des taux AAA de la zone euro (jeu `YC`) | taux zéro-coupon quotidiens, de 3 mois à 30 ans, en % | réutilisation libre **avec mention de la source** (politique de la BCE) |
| `manifest.json` | — | date de récupération, adresse, taille et empreinte SHA-256 de chaque fichier | — |

Les dates de récupération sont enregistrées dans la table `market.data_sources` et affichées à côté de chaque graphique.

## Correspondance des symboles

Colonne `history_symbol` de `market.instruments` : `KO`, `JPM`, `IBM` ; `TTE.PA`, `SAN.PA`, `AIR.PA` ; `CL=F`, `NG=F`, `GC=F`, `SI=F`, `HG=F` ; `EURUSD=X`, `GBPUSD=X`, `JPY=X` (USD/JPY), `CHF=X` (USD/CHF), `EURGBP=X`. Les obligations n'en ont pas : leur prix est calculé (voir plus bas).

## Transformations à l'import

1. **Dates** : chaque bougie est datée de sa journée de bourse, dans le fuseau de la place (`exchangeTimezoneName`). La bougie du jour du téléchargement est écartée : la journée n'était pas finie.
2. **Arrondi** : prix arrondis au pas de cotation de l'instrument (F-MKT-09) ; le plus haut et le plus bas encadrent toujours l'ouverture et la clôture.
3. **Actions** : cours ajustés des divisions d'actions (*splits*), pas des dividendes (valeurs `close` de Yahoo).
4. **Matières premières** : contrat à terme le plus proche, sans correction des changements d'échéance. Les valeurs réelles extrêmes sont gardées, dont le pétrole à **-37,63 USD le 20/04/2020**.
5. **Devises** : trois corrections d'erreurs manifestes (F-MKT-14), listées une par une dans le rapport de `task data:import` :
   - journée isolée retirée (ex. EUR/USD à 1,49 le 08/12/2008, entre deux journées à 1,27 et 1,29) ;
   - clôture reconstruite quand elle est égale à l'ouverture un jour où le cours a bougé (surtout de 2022 à 2025) : elle devient l'ouverture du lendemain (pour la veille du téléchargement, l'ouverture du jour même, déjà connue ; la journée en cours est écartée ensuite) ;
   - mèche aberrante ramenée au corps de la bougie (ex. EUR/GBP à 0,0066 le 17/03/2008). Le record réel (USD/CHF, 15/01/2015, -28 %) est gardé.
6. **Courbes des taux** : modèle de Nelson-Siegel ajusté chaque jour (F-MKT-04), avec **une échelle τ commune** à tout l'historique de la devise (2,05 ans sur les données du 27/10/2026). Les taux au pair du Trésor sont utilisés comme taux zéro (approximation). Courbes enregistrées dans `market.yield_curves`.
7. **Obligations** : prix de chaque émission calculé sur la courbe réelle du jour, plus son écart de crédit (F-MKT-06), source « Prix calculé sur la courbe des taux réelle ».
8. **Corrélations** : estimées sur les 2 dernières années de rendements journaliers (F-MKT-13), enregistrées dans `market.correlation_matrices`, utilisées par le mode Simulé à son redémarrage.

## Reproduire

```bash
task up              # la plateforme doit tourner (base de données)
task data:download   # ~40 s, ~15 Mo
task data:import     # ~10 s, puis redémarrage du fil des prix
```

Relancer les deux commandes met l'historique à jour ; l'import remplace l'historique précédent de chaque instrument.
