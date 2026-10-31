# Taux de change de référence de la BCE — série EXR

| | |
|---|---|
| **Source** | Source: ECB statistics — Banque centrale européenne, Data Portal, série `EXR`, clé `D..EUR.SP00.A` (toutes les devises, quotidien, cours de référence au comptant) |
| **Licence** | réutilisation libre avec mention de la source (politique de réutilisation des statistiques de la BCE) |
| **Récupération** | 31/10/2026, `task data:ml` ; adresse, taille et empreinte SHA-256 dans `manifest.json` |
| **Fichier brut** | `ecb-reference-rates.csv`, 15,2 Mo, format SDMX `csvdata`, détail `dataonly` |
| **Table préparée** | `data/processed/ai/markets/ecb-exr/reference_rates.parquet`, 263 570 lignes, 1,8 Mo |
| **Période** | 04/01/1999 → 30/10/2026, jours de fixation (vers 14 h 15, heure d'Europe centrale) |

## Colonnes de la table préparée

| Colonne | Type | Unité | Contenu |
|---|---|---|---|
| `currency` | texte | code ISO 4217 | devise cotée |
| `date` | date | — | jour de fixation |
| `units_per_euro` | décimal | unités de la devise pour 1 EUR | cours de référence |

44 devises, dont 29 encore cotées. Arrêtées : les monnaies remplacées par l'euro (GRD 2000, SIT 2006, CYP et MTL 2007, SKK 2008, EEK 2010, LVL 2013, LTL 2014, HRK 2022, BGN 31/12/2025), les cours indicatifs ARS, DZD, MAD, TWD (30/10/2020) et RUB (suspendu le 01/03/2022). **Pas de dinar tunisien** : son cours officiel est celui de la BCT (ADR-010).

## Transformations

1. Seules trois colonnes sont gardées : devise, date, cours.
2. Les lignes publiées sans cours (jours fériés TARGET jusqu'en 2012 : 31 décembre, Vendredi saint, 1er mai…) sont comptées, puis retirées.

## Contrôles de qualité (31/10/2026)

| Contrôle | Gravité | Résultat |
|---|---|---|
| Unité : cours pour un euro (`CURRENCY_DENOM` = EUR) | bloquant | ✅ |
| Cours de référence au comptant (`EXR_TYPE` = SP00) | bloquant | ✅ |
| Devise et date renseignées | bloquant | ✅ |
| Jours sans cours (fériés) | signalé | 0,91 % des lignes, retirées |
| Doublons (devise, jour) | bloquant | ✅ aucun |
| Dates lisibles, bornées, croissantes par devise | bloquant | ✅ 04/01/1999 → 30/10/2026 |
| Cours entre 0,001 et 1 000 000 | bloquant | ✅ de 0,370 à 21 034 |
