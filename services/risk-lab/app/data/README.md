# Secteur bancaire tunisien, relevé dans le rapport de la BCT

| | |
|---|---|
| Fichier | `bct-secteur.csv` : un chiffre par ligne, avec son année, son tableau et sa page |
| Source | Banque centrale de Tunisie, *Rapport annuel sur la supervision bancaire 2024* : <https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2024.pdf> |
| Conditions | usage personnel, source citée exactement (conditions du site de la BCT). Seuls ces chiffres sont repris, jamais le rapport. Accord à demander avant toute mise en ligne (ADR-020) |
| Récupération | rapport téléchargé le 31/10/2026 ; chiffres relevés à la main le 06/11/2026 |
| Unités | millions de dinars (`MDT`) et pourcentages (`%`) ; page = numéro imprimé sur la page |
| Groupes | `SECTOR` : les 22 banques résidentes. `ISLAMIC` : les 3 banques islamiques |
| Limite | les chiffres de 2024 sont provisoires selon la BCT |

Rien n'est corrigé ni complété ici. Ce qui en est déduit (les banques conventionnelles, les fonds propres, les banques individuelles) est calculé par `app/domain/bank_panel.py`, et étiqueté comme tel à l'écran.

# Banques américaines et séries macroéconomiques

| | |
|---|---|
| Fichiers | `fdic-panel.csv.gz` : 7 205 lignes banque-année, 400 banques, 2001 à 2025. `macro-usa.csv` : 26 années |
| Sources | FDIC BankFind Suite, données de fin d'année (domaine public) ; Banque mondiale, WDI : croissance du PIB, chômage (CC BY 4.0) et variation annuelle de l'indice S&P Global (source S&P, reprise par la Banque mondiale) ; Réserve fédérale, H.15 : taux à 3 mois, moyenne annuelle (domaine public) |
| Récupération | FDIC et H.15 le 31/10/2026 ; Banque mondiale le 06/11/2026 |
| Échantillon | 100 banques par quartile de taille, graine 20261106, parmi celles présentes au moins 5 ans : les banques disparues pendant la crise restent dans le tirage |
| Reproduire | `uv run --project ../../libs/datasets python -m app.commands.build_stress_panel ../../data` |
| Limite | chiffres révisés de la FDIC, pas ceux connus à l'époque (ADR-020 D5) ; banques américaines seulement : les sensibilités donnent un ordre de grandeur pour la Tunisie |

# Contrats d'assurance automobile (freMTPL2)

| | |
|---|---|
| Fichier | `fremtpl2-sample.csv.gz` : 100 000 contrats tirés au hasard parmi 678 013, 0,9 Mo |
| Source | C. Dutang et A. Charpentier (2018), *CASdatasets: Insurance datasets*, jeux `freMTPL2freq` et `freMTPL2sev`, copie OpenML : <https://www.openml.org/d/41214> et <https://www.openml.org/d/41215> |
| Licence | CC0 selon OpenML ; paquet d'origine CASdatasets sous GPL (2 ou plus). Auteurs cités |
| Récupération | 31/10/2026 (`task data:ml`) |
| Unités | exposition en années, montants en euros |
| Reproduire | `uv run --project ../../libs/datasets python -m app.commands.build_actuarial_data ../../data` |

**Traitements (ADR-038 D2) :** exposition plafonnée à 1 an, au plus 4 sinistres par contrat, montant annuel d'un contrat plafonné à 200 000 EUR, un sinistre déclaré sans aucun montant n'est pas compté, un sinistre sans contrat est écarté. Le tirage est uniforme, graine 20261106.

**Limite :** données d'un assureur français, en responsabilité civile automobile. Les modèles ne valent que pour cette branche et cette monnaie.

Les triangles de la CAS (`data/raw/risk-lab/actuarial/cas-schedule-p`) ne sont **pas** repris ici : leurs conditions interdisent la reproduction et la diffusion. Le provisionnement utilise les exemples du paquet `chainladder` et un triangle synthétique étiqueté.

# Triangles de développement

Livrés avec le paquet `chainladder` (MPL-2.0), jamais copiés ici : RAA (Reinsurance Association of America, 1991), GenIns (Taylor et Ashe, 1983), UK Motor (Christofides, 1997). Le triangle synthétique est généré par `domain/reserving.py`, graine 20261106, et porte le badge « Synthétique » à l'écran.

# Résultats officiels des stress tests, banque par banque (EXT-136)

| | |
|---|---|
| Fichier | `supervisory-results.csv` : 103 banques, 12 Ko ; une ligne par banque et par exercice |
| Sources | Autorité bancaire européenne (EBA), *EU-wide stress test 2025*, publié le 01/08/2025 : <https://eba.europa.eu/eu-wide-stress-test-2025>, fichier <https://www.eba.europa.eu/assets/st25/full_database/763451/TRA_OTH.csv>. Réserve fédérale, *2026 Federal Reserve Stress Test Results*, 24/06/2026 : <https://www.federalreserve.gov/publications/files/2026-dfast-results-20260624.pdf>, fichier <https://www.federalreserve.gov/supervisionreg/files/public_results_DFAST_2026.csv>. Banque d'Angleterre, *Bank Capital Stress Test 2025*, résultats du 02/12/2025 dans le *Financial Stability Report* de décembre 2025, annexe 2, tableau A2.1, p. 146 : <https://www.bankofengland.co.uk/financial-stability-report/2025/december-2025> (EXT-184) |
| Conditions | EBA : « Reproduction of all EBA material on this site is authorised, provided the source is acknowledged » (<https://www.eba.europa.eu/legal-notice>). Réserve fédérale : domaine public, « Please cite to the Board as the source » (<https://www.federalreserve.gov/disclaimer.htm>). Lues le 17/11/2026. Banque d'Angleterre : ses publications restent sa propriété ; usage personnel et interne autorisé, « the Bank typically grants permission for non-commercial re-use », sur demande ; seule sa base statistique est sous Open Government Licence (<https://www.bankofengland.co.uk/legal>, lu le 20/11/2026). Nous citons sept lignes de chiffres avec leur page, sans redistribuer le rapport : **licence à confirmer** avant toute diffusion publique |
| Récupération | EBA le 31/10/2026 (`task data:ml`) ; Réserve fédérale le 17/11/2026 ; Banque d'Angleterre le 20/11/2026 (chiffres relevés à la main, aucun fichier de données publié) |
| Sélection | toutes les banques des deux derniers exercices publiés, sans exception : 64 de l'EBA, 32 de la Réserve fédérale (l'agrégat publié est écarté), 7 de la Banque d'Angleterre |
| Mesure | EBA : ratio CET1 *fully loaded*, du départ retraité de fin 2024 au scénario adverse 2025-2027 ; le minimum est **calculé** ici (le plus bas des trois années), le fichier ne le donne pas. Réserve fédérale : ratios CET1 réel, de fin et **minimum publiés**, scénario sévèrement adverse. Banque d'Angleterre : CET1 de fin 2024 hors transitoire IFRS 9 et **minimum publié** après les mesures de gestion ; la fin de scénario n'est pas publiée (case vide) ; ces banques ne sont pas stressables par notre chaîne (aucun bilan détaillé publié dans un format commun, ADR-097 D3) |
| Reproduire | `uv run --project ../../libs/datasets python -m app.commands.build_supervisory_results ../../data` |
| Limite | chiffres des superviseurs, jamais recalculés par notre chaîne ; deux scénarios différents (adverse de l'EBA, sévèrement adverse de la Fed) ; ratio CET1, quand nos banques tunisiennes sont mesurées au ratio de solvabilité de la BCT |

# Séries macroéconomiques des crises rejouées et des liens entre variables (EXT-163, EXT-166)

| | |
|---|---|
| Fichier | `macro-world.csv` : une ligne par pays et par année, 1990 à 2025, 14 pays (TUN, USA, THA, KOR, IDN, GRC, ITA, ESP, PRT, zone euro, CHE, NGA ; RUS et GBR ajoutés le 20/11/2026, EXT-187) |
| Sources | Banque mondiale, *World Development Indicators*, API v2 : croissance du PIB (`NY.GDP.MKTP.KD.ZG`), chômage, estimation modélisée de l'OIT (`SL.UEM.TOTL.ZS`), inflation (`FP.CPI.TOTL.ZG`), change officiel (`PA.NUS.FCRF`), indices boursiers S&P Global (`CM.MKT.INDX.ZG`), taux débiteur (`FR.INR.LEND`), recettes du tourisme (`ST.INT.RCPT.CD`) ; Eurostat, rendements des emprunts d'État à 10 ans (`irt_lt_mcby_a`) ; U.S. Energy Information Administration, prix annuel moyen du Brent (série `RBRTE`) ; Banque d'Angleterre, rendement nominal à 10 ans des emprunts d'État britanniques, moyenne annuelle (série `IUAAMNPY`, base de données statistique) |
| Licences | Banque mondiale : CC BY 4.0 ; Eurostat : CC BY 4.0 (réutilisation autorisée avec la source) ; EIA : domaine public (œuvre du gouvernement fédéral des États-Unis) ; Banque d'Angleterre, base statistique : Open Government Licence v3.0 (<https://www.bankofengland.co.uk/legal>, lu le 20/11/2026) |
| Récupération | 18/11/2026 ; Russie, Royaume-Uni et taux britannique le 20/11/2026, dans des réponses brutes séparées (`*-rus-gbr.json`, `boe-IUAAMNPY.csv`) pour que les séries des douze premiers pays ne changent pas ; réponses brutes gardées dans `data/raw/risk-lab/macro-world/` avec `manifest.json` |
| Reproduire | `uv run --project ../../libs/datasets python -m app.commands.build_crisis_macro ../../data` (l'API de la Banque mondiale répond en une à quatre minutes par requête : la commande réessaie) |
| Transformations | aucune valeur modifiée ; le Brent est lu dans le tableau annuel de l'EIA ; une série absente reste vide |
| Crises écartées (20/11/2026) | un choc sort des bornes d'un curseur, comme la Corée en 1997 : Russie et LTCM 1998 (change +386 %, inflation +71 points, marchés en baisse de 84 %), crise obligataire de 1994 (actions américaines +59 % en cumulé sur 1994-1996), crise des gilts de 2022 (croissance de 2022 mesurée face à la moyenne 2019-2021, qui contient le recul de 10 % de 2020). Krach de 1987 : déjà écarté (ADR-095 D2). Dégradations de la note souveraine tunisienne : une note n'est pas une série de chocs, et leurs années se confondent avec la COVID-19 et l'inflation de 2022 (ADR-097 D4) |
| Limite | séries révisées d'aujourd'hui, pas celles connues à l'époque ; indices S&P Global en dollars ; pas de taux directeur publié pour la Tunisie dans ces sources : ses crises sont rejouées sans choc de taux, et leur fiche le dit |

# Banques tunisiennes cotées, et la Banque Zitouna, sur leurs états financiers (EXT-171, EXT-185)

| | |
|---|---|
| Fichier | `listed-banks.csv` : 311 lignes, une par chiffre ; colonnes `bank`, `code`, `value` (millions de dinars, ou % pour un ratio), `unit`, `page`, `origin` (`REPORTED` : lu tel quel ; `COMPUTED` : somme ou différence de lignes du même tableau ou de deux pages, dites dans `note`), `note`, `document` (`EF` : états financiers ; `RA` : rapport annuel) |
| Banques | BIAT, BNA, STB, BT, UIB, ATB, UBCI (18/11/2026) ; Attijari Bank, Amen Bank, BH Bank, Wifak Bank (islamique : ses comptes Istithmar en `PARTICIPATORY_DEPOSITS`) et la BTE (19/11/2026, fichiers `attijari_bank_`, `amen_bank_`, `bh_bank_`, `wifakbank_`, `bte_efd311224.pdf`). La BTE n'a que les cinq lignes qui disent pourquoi elle n'est pas stressée (ratio de solvabilité −0,29 %, ADR-095 D6). **Banque Zitouna** (20/11/2026, EXT-185) : islamique, **hors cote**, mais ses états financiers 2024 sont publiés au CMF (`banque_zitouna_efd311224.pdf`) et à la BVMT ; 27 lignes, pages du PDF (le document n'est pas paginé) ; comptes dépôts participatifs (416,4 MDT, p. 28) en `PARTICIPATORY_DEPOSITS`, les comptes d'épargne Tawfir restant comptés comme épargne par prudence ; solvabilité 12,12 % et engagements (créances à la clientèle, 6 282,8 MDT) lus dans son rapport annuel 2024 (pp. 42 et 34) |
| Source | Conseil du Marché Financier, *Avis des sociétés*, « États financiers arrêtés au 31 décembre 2024 » de chaque banque : `https://www.cmf.tn/sites/default/files/pdfs/emetteurs/informations/rapports-societes/<banque>_efd311224.pdf` |
| Conditions | le site du CMF n'affiche aucune condition d'utilisation, seulement « Copyright © 2026 Conseil du Marché Financier ». Ces états financiers sont une publication légale obligatoire des sociétés cotées : seuls des chiffres sont repris, chacun avec sa page ; les PDF restent sur le poste, dans `data/raw/risk-lab/banking/tunisie-etats-financiers/`, jamais redistribués (ADR-095 D4) |
| Récupération | 18/11/2026 ; Russie, Royaume-Uni et taux britannique le 20/11/2026, dans des réponses brutes séparées (`*-rus-gbr.json`, `boe-IUAAMNPY.csv`) pour que les séries des douze premiers pays ne changent pas ; 19/11/2026 pour les cinq suivantes ; 20/11/2026 pour la Banque Zitouna |
| Relevé | à la main, page par page, en milliers de dinars dans le document (en dinars pour Wifak Bank), ramenés en millions ici. Bilan et état de résultat : pages 1 à 4 ; dépôts à vue, créances classées, provisions et engagements : notes, page donnée ligne par ligne |
| Contrôles | `tests/domain/test_listed_banks.py` : le produit net bancaire refait avec les lignes relevées égale celui publié, à 2 milliers de dinars près, pour chaque banque ; dépôts et fonds propres tiennent dans le total des actifs |
| Rapports annuels | le ratio de solvabilité, absent des états financiers sauf à la BNA, est relevé dans le rapport annuel 2024 au CMF (`rapport_<banque>_2024.pdf`, colonne `document` = `RA`) : BIAT 15,38 % (p. 29), STB 15,17 % (p. 41), UIB 15,59 % (p. 42), UBCI 12,5 % (rapport provisoire, p. 78) |
| Non publié | solvabilité de la BT (rapport absent du CMF) et de l'ATB (ratio absent de son rapport) ; créances classées de la STB ; engagements bruts de la STB, l'UIB et l'ATB. Ces lignes sont **estimées** avec les ratios du secteur conventionnel de la BCT, la méthode écrite à côté (F-ST-30) |

# Banques du stress test européen et scénario adverse de l'ESRB (EXT-172, EXT-173)

| | |
|---|---|
| Fichiers | `eba-banks.csv` : 1 194 lignes, une par banque et par ligne de bilan ou de résultat, millions d'euros, fin 2024 ; 63 banques du stress test 2025, dont 56 au profil complet et au pays couvert. `eba-exposures.csv` (19/11/2026) : 923 lignes pour 62 banques, les expositions du recalage (F-ST-32) : crédit par catégorie (`CORPORATE`, `MORTGAGE`, `RETAIL`, `EXPOSURE_SA`, `EXPOSURE_IRB`), titres souverains à la juste valeur hors transaction multipliés par la durée approchée de leur tranche, par pays émetteur (`SOVEREIGN_DURATION_<ISO>`, millions d'euros × années), actifs pondérés des risques de marché et opérationnel. `eba-adverse-2025.csv` : 360 lignes, une par pays et par variable, écarts 2025, 2026, 2027 |
| Sources | Autorité bancaire européenne, *2025 EU-wide transparency exercise*, `https://www.eba.europa.eu/assets/TE2025/Full_database/883401/tr_oth.csv`, et pour le recalage `tr_cre.csv` et `tr_sov.csv` du même dossier (période 202412). Rien ne vient de la base des résultats du stress test, sauf la baisse publiée, qui est la cible. ESRB, *Macro-financial scenario for the 2025 EU-wide banking sector stress test*, classeur du 20/01/2025 : `https://www.esrb.europa.eu/mppa/stress/shared/pdf/esrb.stress_test250120.macrofinancialscenario~1071d75da3.en.xlsx` (le correctif du 26/02/2025 ne touche que les taux de swap en livres, non utilisés) |
| Conditions | EBA : reproduction autorisée avec mention de la source. ESRB : « users of the ESRB's website may make free use of the information obtained directly from it », la source citée et toute transformation signalée (<https://www.esrb.europa.eu/services/disclaimer/html/index.en.html>, lu le 18/11/2026) |
| Récupération | EBA le 31/10/2026 (`task data:ml`), `tr_cre.csv` et `tr_sov.csv` le 19/11/2026 ; ESRB le 18/11/2026, dans `data/raw/risk-lab/banking/eba-2025/scenario-2025/` |
| Reproduire | `uv run --project ../../libs/datasets python -m app.commands.build_eba_panel ../../data` |
| Transformations | banques : sommes de lignes de l'EBA (titres, dépôts de la clientèle hors banques centrales et établissements de crédit, autres revenus) ; titres retenus : à la juste valeur par capitaux propres, et par résultat hors transaction et hors désignation (voir la commande). Scénario : **transformé** en écart au scénario de base de l'ESRB (adverse moins base ; écart cumulé pour l'immobilier résidentiel) ; actions de l'Union et pétrole en écart au point de départ, tels que publiés ; le taux est le taux long de chaque pays |
| Limite | le ratio suivi est le CET1 *fully loaded* ; le point de départ de l'EBA est retraité, le nôtre est celui de la transparence : écart médian de 0,9 point au départ |

# Banques islamiques comparables (EXT-185)

| | |
|---|---|
| Fichier | `islamic-comparables.csv` : 7 lignes, une par chiffre ; colonnes `bank`, `code`, `value` (millions de dirhams, ou %), `unit`, `page` (numéro imprimé), `origin`, `note` |
| Banques | Dubai Islamic Bank (Émirats arabes unis), repère du Golfe ; Wifak Bank et Banque Zitouna viennent de `listed-banks.csv` (stressables) |
| Source | Dubai Islamic Bank, *Consolidated financial statements for the year ended 31 December 2024*, audités par Deloitte (11/02/2025), publiés sur le Dubai Financial Market : <https://feeds.dfm.ae/documents/2025/Feb/11/4544fdaa-d898-496a-8880-7e04d80470c9/DIB%20FS%20-%20Dec%202024%20-%20English.pdf> ; situation financière p. 7 (page en image, lue à l'œil, chiffres recopiés), résultat p. 8, capital (note 48) p. 95 |
| Conditions | publication obligatoire d'une société cotée ; aucune licence affichée sur le document : seuls des chiffres sont repris, avec leur page, le PDF n'est pas redistribué (`data/raw/risk-lab/banking/dib-fs-2024.pdf`). **Licence à confirmer** avant toute diffusion publique |
| Récupération | 20/11/2026 |
| Calculé | rentabilité des fonds propres (résultat net ÷ capitaux propres de fin d'année) et part des financements (financements nets ÷ total des actifs), à partir des chiffres publiés |
| Non stressée | bilan en dirhams, plan de comptes IFRS différent de celui des banques tunisiennes que la chaîne demande (ADR-097 D3) : repère seulement |
| Écartées | Al Rajhi Bank : le site de la banque refuse le téléchargement automatique de ses états financiers (page de protection au lieu du PDF, 20/11/2026) ; les autres banques islamiques du Golfe et du Maghreb n'ont pas été cherchées dans cette mission (à faire) |
