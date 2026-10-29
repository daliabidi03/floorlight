# Historique de marché réel (ANA-03), indicateurs macroéconomiques (UI-06) et comptes annuels (ANA-02)

Fichiers bruts téléchargés par `task data:download`, puis importés par `task data:import` (plateforme démarrée). **Ils ne sont jamais versionnés** (`.gitignore`) : chaque poste les télécharge lui-même. Décision : [ADR-007 D9](../../../docs/decisions/ADR-007-marches-et-donnees.md).

Sans ces fichiers, la plateforme fonctionne avec un **historique synthétique** de 5 ans, affiché « Synthétique » à l'écran (règle d'or 6).

## Contenu

| Fichier | Source | Contenu | Licence / conditions |
|---|---|---|---|
| `yahoo/<SYMBOLE>.json` | Yahoo Finance, graphique journalier (`query1.finance.yahoo.com/v8/finance/chart`) | ouverture, plus haut, plus bas, clôture, volume de chaque journée depuis le 01/01/2007 : 6 actions, 5 matières premières (contrats à terme continus), 5 paires de devises | conditions d'utilisation de Yahoo : **usage personnel et pédagogique** ; données gardées sur le poste, jamais redistribuées |
| `us-treasury/par-yields-<ANNÉE>.csv` | U.S. Department of the Treasury, *Daily Treasury Par Yield Curve Rates* | taux au pair quotidiens, de 1 mois à 30 ans, en % | **domaine public** (œuvre du gouvernement fédéral des États-Unis) |
| `ecb/aaa-spot-rates.csv` | Banque centrale européenne, courbe des taux AAA de la zone euro (jeu `YC`) | taux zéro-coupon quotidiens, de 3 mois à 30 ans, en % | réutilisation libre **avec mention de la source** (politique de la BCE) |
| `bundesbank/zero-yields.csv` | Deutsche Bundesbank, structure par terme des titres fédéraux, méthode de Svensson (jeu `BBSIS`, API SDMX, en-tête `Accept: text/csv`) | taux zéro quotidiens des titres de l'État fédéral allemand, de 1 à 30 ans, en % | réutilisation libre, **sans modification**, avec la mention « Source: Deutsche Bundesbank » |
| `macro/bis-policy-rates.csv` | Banque des règlements internationaux (BRI), série `WS_CBPOL` | taux directeur de fin de mois des 5 zones des devises (États-Unis, zone euro, Royaume-Uni, Japon, Suisse), en % | conditions d'utilisation des statistiques de la BRI : réutilisation libre **en citant la BRI comme source** |
| `macro/bis-inflation.csv` | BRI, série `WS_LONG_CPI` (unité 771) | hausse des prix à la consommation sur un an, mensuelle, 5 zones, en % | idem |
| `macro/oecd-unemployment.csv` | OCDE, `DF_IALFS_UNE_M` | taux de chômage corrigé des variations saisonnières (États-Unis, Royaume-Uni, Japon : mensuel ; Suisse : trimestriel), en % | accès ouvert de l'OCDE, licence **CC BY 4.0** par défaut depuis le 01/07/2024 : citation de la source |
| `macro/oecd-gdp-growth.csv` | OCDE, `DF_QNA_EXPENDITURE_GROWTH_OECD` (mesure `GY`) | croissance du PIB en volume sur un an, trimestrielle, 4 pays, en % | idem |
| `macro/ecb-unemployment.csv` · `macro/ecb-gdp-growth.csv` | BCE, séries `LFSI` et `MNA` | chômage mensuel et croissance du PIB trimestrielle de la zone euro, en % | réutilisation libre **avec mention de la source** (politique de la BCE) |
| `fundamentals/sec-<SYMBOLE>.json` | SEC EDGAR, API `companyfacts` : 9 sociétés américaines (10-K) et 9 sociétés étrangères (20-F), liste dans `fundamentals_sources.py` | tous les chiffres XBRL des rapports déposés à la SEC (10-K, 20-F, 10-Q, 6-K) | informations publiques de la SEC : copie et diffusion libres, **en citant la SEC** ; au plus 10 requêtes par seconde ; **adresse de contact exigée** dans l'en-tête : téléchargés seulement si `SEC_CONTACT_EMAIL` est renseignée dans `.env` (ADR-014 D4) |
| `fundamentals/esef-<SYMBOLE>.json` · `fundamentals/esef-<SYMBOLE>-filings.json` | filings.xbrl.org (XBRL International) : dernier rapport ESEF de TotalEnergies, Sanofi, Airbus et LVMH, et la liste de leurs dépôts | rapport financier annuel au format xBRL-JSON | « aucune restriction » d'utilisation des données selon filings.xbrl.org ; rapports publics déposés à l'AMF et à l'AFM |
| `manifest.json` | — | date de récupération, adresse, taille et empreinte SHA-256 de chaque fichier | — |

Les dates de récupération sont enregistrées dans la table `market.data_sources` et affichées à côté de chaque graphique et du tableau macroéconomique.

## Correspondance des symboles

Colonne `history_symbol` de `market.instruments` : `KO`, `JPM`, `IBM` ; `TTE.PA`, `SAN.PA`, `AIR.PA` ; `CL=F`, `NG=F`, `GC=F`, `SI=F`, `HG=F` ; `EURUSD=X`, `GBPUSD=X`, `JPY=X` (USD/JPY), `CHF=X` (USD/CHF), `EURGBP=X`. Les obligations n'en ont pas : leur prix est calculé (voir plus bas).

## Transformations à l'import

1. **Dates** : chaque bougie est datée de sa journée de bourse, dans le fuseau de la place (voir le point 11). La bougie du jour du téléchargement est écartée : la journée n'était pas finie.
2. **Arrondi** : prix arrondis au pas de cotation de l'instrument (F-MKT-09) ; le plus haut et le plus bas encadrent toujours l'ouverture et la clôture.
3. **Actions** : cours ajustés des divisions d'actions (*splits*), pas des dividendes (valeurs `close` de Yahoo).
4. **Matières premières** : contrat à terme le plus proche, sans correction des changements d'échéance. Les valeurs réelles extrêmes sont gardées, dont le pétrole à **-37,63 USD le 20/04/2020**.
5. **Devises** : trois corrections d'erreurs manifestes (F-MKT-14), listées une par une dans le rapport de `task data:import` :
   - journée isolée retirée (ex. EUR/USD à 1,49 le 08/12/2008, entre deux journées à 1,27 et 1,29) ;
   - clôture reconstruite quand elle est égale à l'ouverture un jour où le cours a bougé (surtout de 2022 à 2025) : elle devient l'ouverture du lendemain (pour la veille du téléchargement, l'ouverture du jour même, déjà connue ; la journée en cours est écartée ensuite) ;
   - mèche aberrante ramenée au corps de la bougie (ex. EUR/GBP à 0,0066 le 17/03/2008). Le record réel (USD/CHF, 15/01/2015, -28 %) est gardé.
6. **Courbes des taux** : modèle de Nelson-Siegel ajusté chaque jour (F-MKT-04), avec **une échelle τ commune** à tout l'historique de chaque source (le 29/10/2026 : Trésor et BCE 2,05 ans, Bundesbank 2,15 ans). Les taux au pair du Trésor sont utilisés comme taux zéro (approximation). Les trois courbes sont enregistrées dans `market.official_curves` (ADR-014) ; celles du Trésor (USD) et de la BCE (EUR) aussi dans `market.yield_curves`, point de départ du mode Simulé.
7. **Obligations** : prix de chaque émission calculé sur **sa** courbe officielle du jour (attribut `officialCurve` : Trésor pour les bons du Trésor, Bundesbank pour le Bund, BCE AAA pour l'OAT et le BTP), plus son écart de crédit (F-MKT-06), source `COMPUTED_FROM_CURVE` (« Calculé »). Le BTA tunisien n'a pas de courbe officielle : son historique reste synthétique.
8. **Corrélations** : estimées sur les 2 dernières années de rendements journaliers (F-MKT-13), enregistrées dans `market.correlation_matrices`, utilisées par le mode Simulé à son redémarrage.
9. **Indicateurs macroéconomiques** (ADR-007 D14) : pourcentages convertis en taux décimaux (3,875 → 0.03875, F-MAC-01) ; pour l'OCDE, seule la fréquence la plus fine de chaque pays est gardée ; une observation manquante (« NaN », ex. inflation américaine d'octobre 2025, non publiée) est ignorée. Enregistrés dans `market.macro_indicators` ; chaque fichier remplace les séries qu'il contient. Sans ces fichiers, l'écran affiche l'instantané du 28/10/2026 (migration 0006).
10. **Comptes annuels** (ADR-007 D15, ADR-014 D4) : pour chaque société, les concepts XBRL de sa table de correspondance (`fundamentals_sources.py`), additionnés pour la dette ; exercice publié et précédent, lus dans les rapports annuels (10-K, 20-F, ESEF) ; seuls les faits annuels et sans axe sont lus. Un indicateur que la société ne balise pas en concept standard reste vide. Enregistrés dans `market.company_fundamentals` ; chaque rapport remplace les chiffres de sa société. Sans ces fichiers, l'écran affiche l'instantané des 28 et 29/10/2026 (migrations 0007 et 0021).
11. **Journée de bourse** : chaque bougie est datée de la journée de bourse de sa place (F-MKT-11). Sur le CME, la séance du soir que Yahoo ajoute après la réouverture (17:00 à Chicago) compte pour le lendemain, puis est écartée avec la journée du téléchargement.

## Reproduire

```bash
task up              # la plateforme doit tourner (base de données)
task data:download   # ~60 s, ~67 Mo (dont ~1,4 Mo de séries macroéconomiques et ~51 Mo de rapports annuels)
task data:import     # ~10 s, puis redémarrage du fil des prix (≈ 3 700 chiffres macroéconomiques)
```

Relancer les deux commandes met l'historique à jour ; l'import remplace l'historique précédent de chaque instrument.
