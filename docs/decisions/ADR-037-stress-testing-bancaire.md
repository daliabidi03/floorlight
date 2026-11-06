# ADR-037 — Stress testing bancaire

- **Statut :** accepté le 06/11/2026, décisions d'application en autonomie.
- **Exigences concernées :** OBJ-08, OBJ-09, ST-00, ST-BNK-01 à 03, ST-MDL-01 à 07, ST-SCN-01 à 11, ST-RES-01 à 07, XAI-ST-01 à 06, ADM-05.
- **Liens :** ADR-003 (banques islamiques), ADR-020 (jeux de données), `docs/formules.md` (F-ST).

## D1 — Le panel vient de ce que la BCT publie

Le rapport de supervision 2024 donne, tableau par tableau, le bilan et les ratios des 22 banques résidentes, et un chapitre entier sur les 3 banques islamiques. `services/risk-lab/app/data/bct-secteur.csv` garde ces chiffres, chacun avec son tableau et sa page.

| Banque du panel | Origine | Badge |
|---|---|---|
| Banques islamiques tunisiennes (3) | publiée, quelques postes déduits | Comptes publiés |
| Banques conventionnelles tunisiennes (19) | calculée : le secteur moins les islamiques | Calculé |
| 3 banques conventionnelles, 3 islamiques (A, B, C) | fictives, calibrées sur leur type | Synthétique |

- **Pas de table `banks`.** La description vit dans le code et le fichier source, comme les jeux de « Données IA » (ADR-028 D14). Aucun utilisateur n'édite une banque, et un chiffre publié ne se corrige pas à l'écran.
- **Ce qui n'est pas publié est dit :** fonds propres déduits du résultat et du ROE, actifs pondérés déduits du ratio de solvabilité, actifs liquides des banques islamiques pris à la part du secteur. Chaque banque porte ces hypothèses, affichées.
- **Aucune banque réelle n'est nommée** : les profils réels sont des agrégats (ADR-003 §5).
- **Montants en `float` :** une projection n'est jamais comptabilisée (CLAUDE.md §9).
