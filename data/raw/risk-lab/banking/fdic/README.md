# FDIC — banques américaines assurées : données trimestrielles et faillites

| | |
|---|---|
| **Source** | Federal Deposit Insurance Corporation, BankFind Suite, API publique `api.fdic.gov` (`/banks/financials`, `/banks/failures`) |
| **Licence** | domaine public (œuvre du gouvernement fédéral des États-Unis) ; source citée |
| **Récupération** | 31/10/2026, `task data:ml` (environ 7 minutes) ; adresse, taille et empreinte SHA-256 de chaque fichier dans `manifest.json` |
| **Fichiers bruts** | 160 Mo : `financials/<AAAAMMJJ>-count.json` (nombre de banques annoncé pour le trimestre) et `financials/<AAAAMMJJ>-p<n>.csv` (pages de 10 000 banques, triées par numéro FDIC) ; `failures.csv` |
| **Tables préparées** | `bank_quarters.parquet` (751 322 lignes, 62 Mo) · `failures.parquet` (4 117 lignes) |
| **Période** | 106 trimestres, du 31/03/2000 au 30/06/2026 (10 274 banques au premier, 4 313 au dernier ; 11 793 en tout) ; faillites du 19/04/1934 au 17/07/2026 |

## `bank_quarters` : une ligne par banque et par trimestre

| Colonne | Champ FDIC | Unité | Contenu |
|---|---|---|---|
| `cert` | `CERT` | — | numéro FDIC de l'établissement |
| `report_date` | `REPDTE` | date | fin du trimestre |
| `name` | `NAMEFULL` | — | nom de l'établissement |
| `total_assets_thousand_usd` | `ASSET` | milliers de USD | total du bilan |
| `deposits_thousand_usd` | `DEP` | milliers de USD | dépôts |
| `net_loans_thousand_usd` | `LNLSNET` | milliers de USD | prêts nets |
| `equity_thousand_usd` | `EQ` | milliers de USD | fonds propres comptables |
| `net_income_ytd_thousand_usd` | `NETINC` | milliers de USD | résultat net cumulé depuis le début de l'année (rapports trimestriels américains) |
| `roa_percent` · `roe_percent` | `ROA` · `ROE` | % annualisé | rentabilité des actifs et des fonds propres |
| `tier1_leverage_ratio_percent` | `RBC1AAJ` | % | ratio de levier Tier 1 (définition PCA) |
| `total_capital_ratio_percent` | `RBCRWAJ` | % | ratio de solvabilité total (fonds propres / actifs pondérés) |
| `noncurrent_loans_ratio_percent` | `NCLNLSR` | % | prêts non performants / prêts bruts |
| `net_charge_offs_ratio_percent` | `NTLNLSR` | % annualisé | pertes nettes sur prêts / prêts |
| `loan_loss_reserve_ratio_percent` | `LNATRESR` | % | provisions / prêts bruts |
| `efficiency_ratio_percent` | `EEFFR` | % | coefficient d'exploitation |

## `failures` : une ligne par faillite ou assistance

`failure_id`, `cert` (absent pour 11,85 % des faillites, surtout anciennes), `name`, `failure_date`, `resolution_type` (`FAILURE` 3 524, `ASSISTANCE` 593), `estimated_loss_thousand_usd`, `total_assets_thousand_usd`, `total_deposits_thousand_usd`. 594 faillites depuis 2000, dont 478 de 2008 à 2012.

## Transformations

1. Pages de chaque trimestre réunies ; champs renommés en anglais explicite, avec l'unité dans le nom.
2. Dates `AAAAMMJJ` (trimestres) et `M/J/AAAA` (faillites) converties en dates.

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Banque, trimestre, total du bilan renseignés | bloquant | ✅ |
| Ratios non calculés | signalé | ✅ ROE absent pour 0,28 % des lignes (bénéfices non distribués négatifs) |
| Doublons (banque, trimestre) | bloquant | ✅ aucun |
| Dates bornées, dans l'ordre ; toutes en fin de trimestre | bloquant | ✅ |
| **Trimestres complets** : lignes reçues = lignes annoncées par l'API | bloquant | ✅ 106 trimestres sur 106 |
| Total du bilan positif | bloquant | ✅ de 66 à 4,09 milliards de milliers de USD |
| **Unité** : plus grand bilan entre 1 000 et 10 000 milliards de USD, en milliers | bloquant | ✅ 4 091 milliards de USD |
| Faillites : champs obligatoires, doublons, dates, type de résolution | bloquant | ✅ |

## Limites

- **Chiffres révisés** : l'API donne la dernière version de chaque rapport, pas celle connue à l'époque. Un modèle de prévision doit le dire (ADR-020 D5).
- Banques américaines seulement, sans banque islamique.
