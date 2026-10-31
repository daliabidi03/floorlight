# freMTPL2 — assurance automobile responsabilité civile (France)

| | |
|---|---|
| **Source** | C. Dutang et A. Charpentier (2018), *CASdatasets: Insurance datasets*, jeux `freMTPL2freq` et `freMTPL2sev` ; copie OpenML (jeux 41214 et 41215, format Parquet) |
| **Licence** | CC0 selon OpenML ; le paquet d'origine CASdatasets est sous GPL (≥ 2) ; auteurs cités |
| **Récupération** | 31/10/2026, `task data:ml` ; taille et empreinte SHA-256 dans `manifest.json` |
| **Fichiers bruts** | `freMTPL2freq.parquet` (7,5 Mo), `freMTPL2sev.parquet` (0,3 Mo) |
| **Tables préparées** | `policies.parquet` (678 013 contrats) · `claims.parquet` (26 639 sinistres) |

Contrats d'un assureur français observés pendant un an au plus (à 1 224 exceptions près) : 358 499 années d'exposition, 36 102 sinistres déclarés. Jeu de référence de la tarification (ACT-01, ACT-03), comme le demande `docs/01`.

## `policies` : un contrat par ligne

| Colonne | Unité | Contenu |
|---|---|---|
| `IDpol` | — | identifiant du contrat |
| `ClaimNb` | nombre | sinistres déclarés pendant l'exposition (0 à 16) |
| `Exposure` | années | durée d'observation du contrat |
| `Area` | A à F | densité de la commune, de rurale (A) à urbaine (F) |
| `VehPower` · `VehAge` · `VehBrand` · `VehGas` | — · années · — · `Regular`/`Diesel` | véhicule |
| `DrivAge` | années | âge du conducteur (18 à 100) |
| `BonusMalus` | coefficient × 100 | 50 (meilleur bonus) à 230 dans les données, 350 au plus |
| `Density` | habitants / km² | densité de la commune |
| `Region` | code | région française (découpage d'avant 2016) |

## `claims` : un sinistre par ligne

`IDpol`, `ClaimAmount` (coût du sinistre en euros, vu à une date récente ; médiane 1 172, maximum 4 075 400).

## Transformations

Identifiants convertis en entiers (OpenML les stocke en décimaux) ; catégories converties en texte. **Aucune ligne retirée, aucune valeur corrigée.**

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Valeurs manquantes | bloquant | ✅ aucune |
| Doublons de contrat | bloquant | ✅ aucun |
| Nombre de contrats annoncé par la documentation (677 991) | signalé | ✅ 678 013 (+22, écart propre à la copie OpenML) |
| Plages : sinistres ≥ 0, exposition > 0, âge 18-100, bonus-malus 50-350, densité ≥ 0 | bloquant | ✅ |
| Zones A à F, carburants permis | bloquant | ✅ |
| Exposition d'au plus un an | signalé | ❗ 1 224 contrats au-delà (jusqu'à 2,01 ans) |
| Montants positifs | bloquant | ✅ |
| Sinistre relié à un contrat connu | signalé | ❗ 195 sinistres sans contrat |
| **Contrat sinistré qui a un montant** | signalé | ❗ **9 116 contrats sur 34 060** déclarent des sinistres sans aucun montant |
| Autant de montants que de sinistres déclarés | signalé | ❗ 7 contrats sur 24 950 |

## À décider en Phase 9

Ces écarts sont connus de la littérature (exemples de scikit-learn sur ce jeu : exposition plafonnée à 1 an, nombre de sinistres ramené à 0 quand aucun montant n'existe). Le choix sera écrit dans un ADR, affiché à l'écran, et la référence simple (GLM de Poisson et Gamma) calculée sur les mêmes données que les modèles plus complexes.
