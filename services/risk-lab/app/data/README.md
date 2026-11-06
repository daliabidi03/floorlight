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
