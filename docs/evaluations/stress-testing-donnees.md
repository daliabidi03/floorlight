# Stress testing : les données, vérifiées une à une (EXT-179)

18/11/2026 · branche `feature/EXT-161-stress-testing-pro` · décisions : [ADR-095](../decisions/ADR-095-stress-testing-professionnel.md) · formules : F-ST-25 à F-ST-31 ([formules.md](../formules.md)) · extraits versionnés : [`services/risk-lab/app/data/README.md`](../../services/risk-lab/app/data/README.md)

La règle 19 (ADR-034) s'applique à chaque valeur : **publiée** (lue telle quelle, avec sa page), **calculée** (à partir de valeurs publiées, méthode écrite), **estimée** (non publiée, méthode écrite, jamais présentée comme lue), **simulée** ou **synthétique** (étiquetée à l'écran).

## 1. Ce que montre l'écran, et sa nature

| Élément | Nature | D'où il vient |
|---|---|---|
| Groupes conventionnel et islamique | publié et calculé | BCT, rapport annuel sur la supervision bancaire 2024 (page par chiffre) |
| BIAT, BNA, STB, BT, UIB, ATB, UBCI | publié, calculé ou estimé, **ligne par ligne** | états financiers 2024 au CMF (page par chiffre) ; estimations dites dans la fiche |
| Banques islamiques A, B, C | **synthétique** | profil moyen du groupe islamique, badge « Synthétique » |
| 56 banques européennes | publié et calculé | EBA, transparence 2025 (fin 2024) |
| Crises rejouées (11) | publié, transformé en écarts | Banque mondiale, Eurostat, EIA, Réserve fédérale (F-ST-27) |
| Scénarios hypothétiques (dinar, pétrole, liquidité, tourisme, immobilier) | **simulé**, calibré sur des épisodes observés | Banque mondiale, EIA ; BCT 2020 (graphe 4, p. 50) pour les parts sectorielles |
| Variables déduites | calculé par des relations estimées | F-ST-28, sept relations, trois retenues |
| Scénario adverse de l'EBA, pays par pays | publié, transformé en écart à la base | ESRB, classeur du 20/01/2025 |
| Notre baisse de CET1 face à l'EBA | calculé (notre chaîne) contre publié (EBA) | F-ST-31 |

## 2. Les sources, chacune avec son lien, sa date et sa licence

| Source | Lien | Récupérée le | Conditions |
|---|---|---|---|
| BCT, rapports sur la supervision bancaire 2011 à 2024 | `bct.gov.tn/bct/siteprod/documents/sup_bc_fr_<année>.pdf` | 31/10/2026 | usage personnel, source citée ; PDF non redistribués (ADR-020) |
| CMF, états financiers 2024 de sept banques cotées | `cmf.tn/sites/default/files/pdfs/emetteurs/informations/rapports-societes/<banque>_efd311224.pdf` | 18/11/2026 | aucune condition affichée (« Copyright © 2026 CMF ») ; publication légale ; chiffres repris avec leur page, PDF non redistribués (ADR-095 D4) — **à confirmer avec l'encadrant avant diffusion publique** |
| EBA, transparence 2025 et stress test 2025 | `eba.europa.eu/assets/TE2025/Full_database/883401/tr_oth.csv` ; `eba.europa.eu/eu-wide-stress-test-2025` | 31/10/2026 | reproduction autorisée avec la source |
| ESRB, scénario macrofinancier 2025 | `esrb.europa.eu/mppa/stress/shared/pdf/esrb.stress_test250120.macrofinancialscenario~1071d75da3.en.xlsx` | 18/11/2026 | usage libre, ESRB cité, transformation signalée |
| Réserve fédérale, stress test 2026 | `federalreserve.gov/publications/files/2026-dfast-results-20260624.pdf` | 17/11/2026 | domaine public, source citée |
| Banque mondiale, World Development Indicators | API v2 | 18/11/2026 | CC BY 4.0 |
| Eurostat, rendements à 10 ans (`irt_lt_mcby_a`) | API Eurostat | 18/11/2026 | CC BY 4.0 |
| EIA, Brent annuel (`RBRTE`) | `eia.gov` | 18/11/2026 | domaine public |
| FDIC, panel des banques américaines | `fdic.gov` | 31/10/2026 | domaine public (sensibilité du crédit, F-ST-03) |

## 3. Les banques cotées, ligne par ligne

Chaque profil a 18 lignes. Bilan et compte de résultat sont **lus** (pages 1 à 4 des états financiers), sommes et différences de lignes **calculées**. Restent :

| Banque | Total des actifs (MDT) | Solvabilité | Créances classées | Lignes estimées |
|---|---|---|---|---|
| BIAT | 24 996 | **15,38 % publiée** (rapport annuel, p. 29) | 7,0 % (p. 13) | aucune |
| BNA | 22 459 | **23,88 % publiée** (états financiers, p. 18) | 22,5 % (p. 19) | aucune |
| STB | 14 934 | **15,17 % publiée** (rapport annuel, p. 41) | 15,2 % estimé (taux du secteur) | engagements, créances classées |
| BT | 8 639 | 27,0 % estimée | 6,9 % (p. 37) | actifs pondérés |
| UIB | 8 236 | **15,59 % publiée** (rapport annuel, p. 42) | 10,1 % publié (p. 52), montant estimé | engagements, créances classées |
| ATB | 8 382 | 11,2 % estimée | 16,7 % (montant p. 14, engagements estimés) | actifs pondérés, engagements |
| UBCI | 5 176 | **12,5 % publiée** (rapport annuel provisoire, p. 78) | 5,8 % (p. 20, bilan seul) | aucune |

Une solvabilité publiée donne les actifs pondérés comme pour le secteur : capitaux propres ÷ ratio (F-ST-02, F-ST-30), et le ratio de départ est celui de la banque. Une solvabilité « estimée » (BT, ATB) vient d'actifs pondérés estimés avec la densité du secteur (0,60 du total des actifs, BCT 2024) : elle n'est **pas** le ratio de la banque. Le rapport annuel de la BT n'est pas au CMF ; celui de l'ATB ne donne pas le ratio.

**Contrôle de relevé** (`test_listed_banks.py`) : pour les sept banques, intérêts perçus − encourus + commissions perçues − encourues + gains sur titres + revenus du portefeuille = produit net bancaire publié, à 2 milliers de dinars près ; dépôts et capitaux propres tiennent dans le total des actifs.

**Absentes** : Attijari Bank, Amen Bank, BH Bank, Wifack International Bank (la seule islamique cotée) ne publient pas leurs états 2024 au CMF sous le même nom de fichier (réponse 404 le 18/11/2026).

## 4. Les relations entre variables

Sept relations estimées par moindres carrés ; retenues si |t| ≥ 2 et du signe attendu (ADR-095 D3) :

| Relation | Données | Coefficient | t | R² | Retenue |
|---|---|---|---|---|---|
| Tourisme → croissance | Tunisie 1996-2020 | +0,116 | 5,41 | 0,65 | oui |
| Change (un an après) → croissance | Tunisie 1996-2020 | −0,123 | −2,00 | 0,65 | non, juste sous le seuil |
| Croissance → chômage (Okun) | Tunisie 1992-2025 | −0,163 | −2,58 | 0,17 | oui |
| Inflation → taux | États-Unis 2000-2024 | +0,474 | 2,05 | 0,15 | oui |
| Change → inflation | Tunisie 1991-2025 | +0,006 | 0,12 | 0,00 | non |
| Pétrole → inflation | Tunisie 1991-2025 | +0,013 | 1,63 | 0,07 | non |
| Pétrole → croissance | Tunisie 1991-2025 | +0,035 | 2,04 | 0,11 | non, signe contraire |

Le sujet citait « change et inflation » : sur les chiffres annuels publics, la relation n'existe pas (t = 0,12). Elle est montrée, non retenue, avec sa raison.

## 5. La validation face à l'EBA

Sur 56 banques du stress test européen 2025, stressées par notre chaîne sous le scénario adverse de l'ESRB de leur pays : 11 retrouvent la baisse de CET1 de l'EBA à un point près, 24 à deux points ; baisse médiane 4,4 points pour nous, 2,6 pour l'EBA ; corrélation des rangs −0,06. **Notre chaîne a le bon ordre de grandeur en moyenne, mais ne classe pas les banques comme l'EBA** : sensibilité du crédit estimée sur les banques américaines, titres réévalués sans couvertures, pas de risque opérationnel. Une première version comptait les actifs de transaction, désignés et au coût amorti comme titres réévalués (baisse médiane 9,4 points) : corrigée, la raison est écrite dans la commande.

## 6. À confirmer, à compléter

- Licence des états financiers du CMF : aucune condition affichée ; usage limité aux chiffres avec leur page. À confirmer avant toute diffusion publique.
- Ratio de solvabilité de la BT et de l'ATB : à chercher ailleurs (rapport de la BT absent du CMF, ratio absent de celui de l'ATB).
- Quatre banques cotées absentes (§ 3).
- Aucun taux directeur tunisien dans les sources retenues : les crises tunisiennes sont rejouées sans choc de taux, et la relation inflation → taux est estimée sur les États-Unis, ce que la fiche dit.
- L'histoire de démonstration (`infra/scripts/seed_story.py`) utilise encore la banque fictive C, retirée du panel mais lisible : à reporter sur une vraie banque.
