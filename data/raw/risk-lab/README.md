# Jeux de données du Risk Lab : stress testing bancaire (Phase 8) et actuariat (Phase 9)

Téléchargés par `task data:ml` (paquet [`libs/datasets`](../../../libs/datasets/README.md)), préparés en tables Parquet dans `data/processed/risk-lab/`. **Jamais versionnés** : chaque poste les télécharge lui-même. Décisions, jeux écartés et raisons : [ADR-020](../../../docs/decisions/ADR-020-jeux-de-donnees-de-l-ia.md).

| Jeu | Dossier | Licence ou conditions | Préparé le 31/10/2026 |
|---|---|---|---|
| FDIC : banques américaines par trimestre (2000 → 2026), faillites (1934 → 2026) | [`banking/fdic`](banking/fdic/README.md) | domaine public | 751 322 + 4 117 lignes |
| EBA : transparence 2025 et test de résistance 2025 | [`banking/eba-2025`](banking/eba-2025/README.md) | réutilisation avec mention de la source | 91 277 + 23 817 + 64 128 lignes |
| BCT : rapports annuels de supervision bancaire (2011 → 2024) | [`banking/bct-supervision`](banking/bct-supervision/README.md) | usage personnel, source citée | 14 rapports PDF |
| freMTPL2 : assurance automobile française, fréquence et coût | [`actuarial/fremtpl2`](actuarial/fremtpl2/README.md) | CC0 selon OpenML (paquet d'origine sous GPL) | 678 013 contrats, 26 639 sinistres |
| CAS Loss Reserving (Schedule P) : triangles de 6 branches | [`actuarial/cas-schedule-p`](actuarial/cas-schedule-p/README.md) | recherche personnelle non commerciale | 71 650 lignes |

## Écartés ou non disponibles

| Demandé | Raison |
|---|---|
| Indicateurs prudentiels de l'IFSB (banques islamiques) | Conditions de réutilisation introuvables ; téléchargement automatisé refusé (403). Les banques islamiques tunisiennes restent couvertes par les rapports de la BCT. |
| Rapports annuels des banques tunisiennes | Aucune licence explicite sur les sites des banques. |
| Tables de l'EBA sur le risque de crédit et les expositions souveraines | Disponibles, mais 214 Mo pour des données que les modèles prévus n'utilisent pas. |

## Avant toute mise en ligne

Les conditions de la BCT (usage personnel) et de la CAS (recherche personnelle, ni reproduction ni diffusion) suffisent à un usage pédagogique local. Avant une mise en ligne ouverte à d'autres : demander leur accord, ou ne garder que les jeux du domaine public et sous licence ouverte (ADR-020, Conséquences).
