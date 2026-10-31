# CAS Loss Reserving Database (Schedule P)

| | |
|---|---|
| **Source** | Casualty Actuarial Society, *Loss Reserving Data Pulled From NAIC Schedule P*, mise à jour de décembre 2025 ; données compilées pour la CAS par S&P Global Market Intelligence. À citer : « accessed from the CAS web page, as compiled for the CAS by S&P » |
| **Conditions** | recherche personnelle non commerciale : consultation et stockage temporaire, ni reproduction ni diffusion, aucun entraînement d'IA générative (conditions d'utilisation de la CAS). **Gardés sur le poste** ; accord à demander avant toute mise en ligne (ADR-020) |
| **Récupération** | 31/10/2026, `task data:ml` ; adresse, taille et empreinte SHA-256 dans `manifest.json` |
| **Fichiers bruts** | 6 CSV, 5,1 Mo : `commercial_auto`, `workers_compensation`, `medical_malpractice`, `product_liability`, `other_liability`, `private_passenger_auto` |
| **Table préparée** | `triangles.parquet`, 71 650 lignes |

Triangles de développement de sinistres d'assureurs américains : 10 années de survenance (1998 → 2007) suivies chacune 10 ans (jusqu'en 2016). Le triangle supérieur sert à estimer, le carré complet à **vérifier** une méthode de provisionnement (ACT-04) : on connaît la vraie charge finale.

| Branche (`line`) | Assureurs | Lignes |
|---|---|---|
| `commercial_auto` | 157 | 14 640 |
| `medical_malpractice` | 34 | 3 290 |
| `other_liability` | 236 | 22 020 |
| `private_passenger_auto` | 143 | 13 250 |
| `product_liability` | 70 | 6 350 |
| `workers_compensation` | 132 | 12 100 |

## Colonnes

Définitions du dictionnaire de la CAS. **L'unité n'y est pas écrite** : les milliers de dollars sont déduits, puis vérifiés à chaque préparation par un ordre de grandeur connu (contrôle « Unité » plus bas).

| Colonne | Unité | Contenu |
|---|---|---|
| `line` | — | branche (ajoutée à la préparation) |
| `GRCODE` · `GRNAME` | — | code et nom du groupe d'assurance (NAIC) |
| `AccidentYear` · `DevelopmentYear` · `DevelopmentLag` | année · année · 1 à 10 | survenance, année d'observation, délai |
| `IncurredLosses` | milliers de USD | charge des sinistres et des frais affectés, déclarée en fin d'année (« incurred losses and allocated expenses reported at year end ») |
| `CumPaidLoss` | milliers de USD | sinistres et frais affectés payés, cumulés en fin d'année |
| `BulkLoss` | milliers de USD | provisions globales et IBNR déclarées en fin d'année |
| `EarnedPremDIR` · `EarnedPremCeded` · `EarnedPremNet` | milliers de USD | primes acquises l'année de survenance : directes et acceptées, cédées, nettes |
| `Single` | 0 ou 1 | 1 si l'entité est une compagnie seule plutôt qu'un groupe |
| `PostedReserves2007` | milliers de USD | provisions publiées en 2007 |

## Transformations

Les six fichiers sont réunis en une table, avec la colonne `line`. Aucune valeur modifiée.

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Valeurs manquantes | bloquant | ✅ aucune |
| Doublons (branche, assureur, survenance, délai) | bloquant | ✅ aucun |
| Survenances 1998-2007, délais 1-10 | bloquant | ✅ |
| Année de développement = survenance + délai − 1 | bloquant | ✅ |
| 10 délais pour chaque survenance | bloquant | ✅ |
| 10 années de survenance par assureur | signalé | ❗ 5 150 lignes d'assureurs entrés ou sortis pendant la période |
| Charges et paiements ≥ 0 | signalé | ❗ 555 charges et 724 paiements négatifs (recours, sauvetages, corrections des formulaires d'origine) |
| **Unité** : plus grosses primes automobiles d'une année entre 10 et 100 milliards de USD, en milliers | bloquant | ✅ 18,2 milliards de USD (State Farm, 2004) |
