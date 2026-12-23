# Données des migrations du moteur de marché

## `calendriers_des_places_2026_2027.json`

Jours fermés et séances écourtées de chaque place de cotation, pour 2026 et 2027 (jours ouvrés seulement). Lu une seule fois par la migration `0014_catalogue_elargi.py`, qui les range dans `markets.schedule` (`closedDates`, `earlyCloses`, `calendarSource`, `calendarUntil`).

| Places | Source | Licence | Relevé le | Couverture |
|---|---|---|---|---|
| NYSE, Nasdaq, Euronext Paris et Amsterdam, Xetra, SIX, Tokyo, Hong Kong, Taïwan, Corée, B3, bons du Trésor US et emprunts de la zone euro | bibliothèque `exchange_calendars` 4.13.2 (calendriers XNYS, XNAS, XPAR, XAMS, XETR, XSWX, XTKS, XHKG, XTAI, XKRX, BVMF) | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2027 |
| NSE (Inde) | `exchange_calendars`, calendrier XBOM (jours fériés communs à la BSE et à la NSE) | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2026 (2027 pas encore publié par la source) |
| CME Globex, céréales du CBOT | `exchange_calendars`, calendrier CMES (contrats actions du CME), appliqué aux matières premières | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2027 |
| Café et sucre d'ICE Futures U.S. | `exchange_calendars`, calendrier IEPA | Apache-2.0 | 28/10/2026 | jusqu'au 31/12/2027 |
| Bourse de Tunis, bons du Trésor tunisiens | page « Jours fériés » de la Bourse de Tunis (tunis-stockexchange.com) | information publique, citée | 28/10/2026 | 2026 seulement (2027 pas encore publié) |

**Transformations :** pour chaque calendrier, jours ouvrés (lundi-vendredi) moins les séances de la bibliothèque = jours fermés ; clôtures anticipées converties en heure locale de la place (« 13:00 »). Pour Tunis, les jours fériés de 2026 qui tombent en semaine. Aucune donnée inventée : une place sans calendrier publié (Forex) n'en a pas.

**Renouvellement :** chaque année, régénérer le fichier de l'année suivante avec la même méthode, dans une nouvelle migration.

## `calendriers_nouvelles_places_2026_2027.json`

Jours fermés et séances écourtées des 9 places ajoutées par l'étape D (ADR-016 D5), pour 2026 et 2027 (jours ouvrés seulement). Lu une seule fois par la migration `0026_catalogue_de_500_instruments.py`.

| Places | Source | Licence | Relevé le | Couverture |
|---|---|---|---|---|
| London Stock Exchange, Euronext Milan, Bolsa de Madrid, Euronext Bruxelles, Nasdaq Helsinki | bibliothèque `exchange_calendars` 4.13.2 (calendriers XLON, XMIL, XMAD, XBRU, XHEL) | Apache-2.0 | 30/10/2026 | jusqu'au 31/12/2027 |
| Cboe BZX | `exchange_calendars`, calendrier XNYS (actions américaines) | Apache-2.0 | 30/10/2026 | jusqu'au 31/12/2027 |
| Cacao, coton et jus d'orange d'ICE Futures U.S. | `exchange_calendars`, calendrier IEPA (déjà celui du café et du sucre) ; horaires de séance : pages des contrats sur ice.com | Apache-2.0 ; information publique, citée | 30/10/2026 | jusqu'au 31/12/2027 |

**Transformations :** les mêmes que pour le fichier précédent. Le script `data/seeds/calendriers/generer_calendriers.py` reproduit le fichier à l'identique.

## `catalogue_elargi.json`

Le catalogue de l'étape D (ADR-016) : 1 020 instruments ajoutés aux 62 d'origine, et les compléments de 27 instruments d'origine (secteur commun, ISIN, LEI, site officiel, indices). Lu une seule fois par la migration `0026_catalogue_de_500_instruments.py`.

| Contenu | Source | Licence | Relevé le |
|---|---|---|---|
| Constituants du S&P 500, de l'Euro Stoxx 50, du CAC 40, du DAX, du FTSE 100, du SMI, du TOPIX Core30, du NIFTY 50, du Hang Seng et du TUNINDEX ; secteur de chaque liste | Wikipédia (pages des listes, citées une à une dans `lists`) | CC BY-SA 4.0 | 30/10/2026 |
| ISIN, LEI, site officiel, CIK de la SEC, nom anglais des sociétés japonaises | Wikidata | CC0 | 30/10/2026 |
| Prix de référence (dernière clôture), volatilité sur un an (F-RSK-01), volume quotidien moyen sur 60 séances | Yahoo Finance, graphique journalier d'un an (ADR-010 D2) | conditions d'utilisation de Yahoo : usage personnel, source citée sur chaque fiche | 30/10/2026 |
| Paires du dinar | Banque centrale de Tunisie, cours moyens publiés (ADR-010) | information publique, citée | 30/10/2026 |
| Écart des emprunts d'État de la zone euro | BCE, statistiques de convergence (taux à 10 ans), dernier mois publié | réutilisation libre, source citée | 30/10/2026 |
| Base de 10 TND des valeurs du TUNINDEX | **synthétique** : aucune source libre ne publie leurs cours (ADR-016 D6) ; étiquetée sur chaque fiche | — | — |

**Transformations :**
- secteurs ramenés aux 11 secteurs GICS (`domain/sector_taxonomy.py`) ; une étiquette inconnue arrête la construction ;
- symboles suffixés par place en cas de doublon (`BA-L`, `SAN-MC`) ;
- pas de cotation par F-MKT-18 ; cotations en centièmes ramenées à l'unité.

**Retraits (`dropped`) :** 4 sociétés, chacune avec sa raison :
- Compass Group et IHG Hotels & Resorts : cotées en USD à Londres ;
- Metlen : cotée en EUR à Londres ;
- Partners Group : aucun cours chez Yahoo.

**Reconstruction :** `task data:catalogue` (environ 35 minutes la première fois). Les réponses des sources sont gardées dans `data/raw/catalogue-build/`, jamais versionné ; une construction interrompue reprend sans redemander ce qui est déjà téléchargé. Le fichier ne change qu'avec une nouvelle migration.

## `scenarios_de_marche.json`

Les cinq scénarios de marché livrés avec la plateforme (FOR-05, ADR-025) : krach, hausse brutale des taux, bulle, flash crash, crise de liquidité. Lu une seule fois par la migration `0034_scenarios_de_marche.py`, qui les range dans `market_scenarios` ; ensuite, le formateur les modifie depuis la console (ADM-10).

| Contenu | Source | Licence | Écrit le |
|---|---|---|---|
| Textes (situation, phases, nouvelles, leçon), répartitions, objectifs, mouvements et volatilités des phases | rédigés pour Floorlight ; chaque scénario cite l'épisode réel dont il s'inspire (krach d'octobre 1987, hausse des taux de 2022, bulle internet de 1999-2000, flash crash du 6 mai 2010, crise de liquidité de mars 2020) | contenu du projet | 03/11/2026 |

**Données synthétiques :** les cours des scénarios sont fictifs (actifs génériques à base 100) et générés à chaque partie avec sa graine (F-SCN-01) ; l'écran porte le badge « Simulé ». Les mouvements ne prétendent pas reproduire les chiffres des épisodes réels.

**Vérification :** `tests/domain/scenarios/test_scenarios.py` relit le fichier par le codec et les bornes du domaine.

## `etf.json`

Les huit ETF du catalogue (EXT-244, ADR-113), écrits par `task data:etf` et relus par la migration
0056. Nom, indice suivi et émetteur : pages des émetteurs. Cours de départ (dernière séance finie),
volatilité et volume moyen : Yahoo Finance, au jour écrit dans chaque ligne.
