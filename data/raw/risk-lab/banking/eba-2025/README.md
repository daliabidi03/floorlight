# EBA — exercice de transparence 2025 et test de résistance 2025

| | |
|---|---|
| **Source** | European Banking Authority : *2025 EU-wide transparency exercise* (base complète) et *2025 EU-wide stress test* (base complète) |
| **Licence** | réutilisation autorisée avec mention de la source (conditions du site de l'EBA) |
| **Récupération** | 31/10/2026, `task data:ml` ; `tr_cre.csv` et `tr_sov.csv` le 19/11/2026 (recalage face à l'EBA, F-ST-32) ; adresse, taille et empreinte SHA-256 dans `manifest.json` |
| **Fichiers bruts** | 241 Mo. `transparency-2025/` : `tr_oth.csv`, `tr_mrk.csv`, `tr_cre.csv` (crédit par catégorie, 123 Mo), `tr_sov.csv` (dette souveraine par pays émetteur, 91 Mo), dictionnaire `SDD.xlsx`, métadonnées `TR_Metadata.xlsx`. `stress-test-2025/` : `TRA_OTH.csv`, `Data_Dictionary.xlsx`, `Metadata_TR.xlsx` |
| **Tables préparées** | `transparency_other.parquet` (91 277 lignes) · `transparency_market_risk.parquet` (23 817) · `stress_test_results.parquet` (64 128) |

- **Transparence** : 120 banques de 26 pays, données réelles de septembre 2024, décembre 2024, mars 2025 et juin 2025 (bilan, résultat, fonds propres, levier, actifs pondérés, risque de marché). Exercice annoncé comme le dernier sous cette forme par l'EBA.
- **Test de résistance** : 64 banques de 17 pays ; réel 2024 (et retraité), puis projections 2025, 2026 et 2027 sous scénario de **base** et scénario **adverse**.

## Colonnes

| Colonne | Contenu |
|---|---|
| `lei` | identifiant LEI de la banque |
| `country` | pays de l'autorité de supervision |
| `bank_name` | nom (test de résistance seulement) |
| `period` | `AAAAMM` ; 201801 = ouverture d'IFRS 9 dans le test de résistance |
| `item` | code de la ligne, défini dans le dictionnaire (`SDD.xlsx`, `Data_Dictionary.xlsx`) |
| `label` | libellé de la ligne (transparence seulement) |
| `scenario` | 0 sans scénario, 1 réel, 2 base, 3 adverse, 11 réel retraité (feuille *Scenario* des métadonnées) |
| `amount` | **millions d'euros** pour les montants, **%** pour les ratios : l'unité dépend de la ligne (dictionnaire) |
| autres | dimensions de la source gardées telles quelles (`ASSETS_FV`, `ASSETS_Stages`, `Exposure`, `Financial_instruments`, `Portfolio`, `MKT_Modprod`, `Mkt_risk`, `Fact_char`, `Row`, `Column`, `Sheet`…) |

## Transformations

Colonnes principales renommées en anglais simple ; aucune valeur modifiée.

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Banque, pays, période, ligne renseignés | bloquant | ✅ (les trois tables) |
| Montants non déclarés | signalé | ✅ 4,34 % (transparence), 0 (risque de marché), 2 lignes (test de résistance) |
| Périodes permises | bloquant | ✅ |
| Scénarios permis | bloquant | ✅ |
| Doublons de la clé complète | bloquant | ✅ aucun |
| **Unité** : plus grand total du bilan entre 1 et 10 millions de millions d'euros | bloquant | ✅ 2 573 934 (juin 2025) et 2 432 823 (décembre 2024) : BNP Paribas, environ 2 500 milliards d'euros |

## Limites

- Les projections 2025 à 2027 du test de résistance sont des **résultats de scénario**, pas des observations (ADR-020 D5).
- Aucune banque islamique : la comparaison conventionnelles / islamiques (ST-BNK-01) s'appuiera sur les rapports de la BCT.
