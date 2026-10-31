# Taux des titres du Trésor américain à maturité constante — Réserve fédérale, H.15

| | |
|---|---|
| **Source** | Board of Governors of the Federal Reserve System, *H.15 Selected Interest Rates*, programme de téléchargement de données (`federalreserve.gov/datadownload`, paquet `bf17364827e38702b42a58cf8eaa3f78`) |
| **Licence** | domaine public (données de la Réserve fédérale) ; source citée |
| **Récupération** | 31/10/2026, `task data:ml` ; adresse, taille et empreinte SHA-256 dans `manifest.json` |
| **Fichier brut** | `h15-treasury-constant-maturities.csv`, 1,0 Mo : 5 lignes d'en-tête (description, unité, multiplicateur, devise, identifiant), puis une colonne par maturité |
| **Table préparée** | `data/processed/ai/markets/fed-h15/treasury_constant_maturities.parquet`, 147 509 lignes, 0,6 Mo |
| **Période** | 02/01/1962 → 29/10/2026, jours ouvrés |

Remplace FRED, dont les conditions interdisent l'entraînement de modèles (ADR-020 D3).

## Colonnes de la table préparée

| Colonne | Type | Unité | Contenu |
|---|---|---|---|
| `date` | date | — | jour de la cotation |
| `series` | texte | — | identifiant de la série H.15 (ex. `RIFLGFCY10_N.B`) |
| `rate_percent` | décimal | % par an | rendement de marché à maturité constante, base « investissement » |
| `maturity_months` | entier | mois | 1, 3, 6, 12, 24, 36, 60, 84, 120, 240, 360 |

Chaque série commence à sa création : 1 an, 3, 5, 10 et 20 ans en 1962 ; 7 ans en 1969 ; 2 ans en 1976 ; 30 ans en 1977 ; 3 et 6 mois en 1981 ; 1 mois en 2001. Le 20 ans a un trou de 1987 à 1993 et le 30 ans de 2002 à 2006 (séries suspendues par le Trésor).

## Transformations

1. Passage d'une colonne par maturité à une ligne par série et par jour.
2. Les valeurs `ND` (*no data* : jour férié) et les cases vides (série pas encore créée ou suspendue) sont retirées, après avoir été comptées.
3. Ajout de la maturité en mois.

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Unité de chaque série = `Percent:_Per_Year` (en-tête) | bloquant | ✅ |
| Jours sans cotation et séries pas encore créées | signalé | 20,71 % des cases, retirées |
| Séries attendues seulement | bloquant | ✅ |
| Doublons (série, jour) | bloquant | ✅ aucun |
| Dates lisibles, bornées (1962 → jour de la préparation), croissantes par série | bloquant | ✅ |
| Taux entre −1 % et 20 % | bloquant | ✅ de 0 % à 17,43 % (septembre 1981) |
