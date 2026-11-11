# ADR-059 — Trader expliqué : carnet simulé du modèle, « Votre ordre » sourcé, analyse d'un ordre

- **Statut :** accepté le 11/11/2026, décisions prises en autonomie (programme de la semaine, lot F).
- **Exigences :** EXT-74, EXT-75, EXT-76 ; renforce TRD-01 à TRD-03, FOR-01, UI-07, EXT-28.
- **Liens :** [ADR-002](ADR-002-architecture.md) D7 (un seul modèle d'exécution), [ADR-012](ADR-012-trading-portefeuille-risque.md), [ADR-045](ADR-045-portefeuilles-d-exemple.md), [ADR-058](ADR-058-marches-expliques.md).

## Contexte

La demande : expliquer chaque champ de « Votre ordre » et d'où vient chaque valeur (prix, fourchette, frais), avec un guide simple « comment trader ici » ; un carnet d'ordres en tableau, avec sa profondeur, un graphique de profondeur, les dernières transactions, la fourchette en direct et les statistiques de la séance, simulé et étiqueté ; des ordres du portefeuille d'exemple compréhensibles, chacun ouvrant une fenêtre d'analyse (raison, moment, prix, frais, résultat, graphique avec l'entrée et la sortie, risque au moment de l'ordre). Plus trois reprises de la critique du lot C sur cet écran.

## D1 — Le carnet se déduit du modèle d'exécution

| Option | Pour | Contre |
|---|---|---|
| **Carnet implicite : à chaque prix, la quantité que le modèle exécuterait jusqu'à lui (F-TRD-14), retenue** | le carnet et l'exécution ne peuvent pas se contredire ; une seule loi (racine carrée, F-TRD-05), inversée ; calcul écrit une fois, dans `libs/execution-model` | il ne montre pas les ordres des autres utilisateurs |
| Ordres tirés au hasard autour du prix | ressemble à un vrai carnet | invente des quantités qu'aucun ordre ne rencontrera (règle d'or 19) |
| Un vrai carnet | réel | payant (0 € exigé) |

Les niveaux tombent sur une grille régulière au pas de cotation ; les quantités sont en lots entiers, arrondies vers le bas. Une propriété est testée sur des prix tirés au hasard : le total d'un niveau ne glisse jamais au-delà de son prix, un lot de plus le dépasserait. Le carnet porte le badge « Simulé ».

## D2 — « Dernières transactions » : les minutes publiées, pas des transactions inventées

Les transactions une à une sont payantes. L'écran montre les dernières minutes du fil des prix (dernier prix, écart avec la minute d'avant) avec leur source. Pas de volume par minute : en réel différé, le fournisseur donne le volume cumulé de la séance, qu'on afficherait à tort comme celui de la minute (vu en vérifiant l'écran : 116 millions de titres sur une minute).

## D3 — « Votre ordre » : les bulles, puis la provenance des valeurs

Chaque champ du ticket a sa bulle, avec les quatre réponses du glossaire (ADR-058 D1). Sous l'estimation, une ligne dit d'où viennent les valeurs : le dernier prix, sa source et son heure, puis la fourchette, les frais et le glissement appliqués à cet instrument, lus dans la même réponse que le carnet (une requête, déjà en cache). Le guide « Comment trader ici » est écrit dans market-engine et lit les coûts en vigueur par classe d'actif : ce que l'administrateur règle, le guide le dit.

## D4 — La raison d'un ordre, et celle des ordres d'exemple

Un ordre peut porter sa raison, une phrase facultative de 280 caractères au plus (colonne `orders.note`, V78), envoyée avec l'ordre et jamais avec l'estimation. Les 11 ordres du portefeuille d'exemple reçoivent la leur : la migration les reconnaît à leur instrument, leur sens et leur type, passés dans les cinq minutes du premier ordre du portefeuille, pour ne jamais toucher un ordre que l'utilisateur aurait passé ensuite ; `task seed` écrit les mêmes phrases pour une base neuve. Un ordre automatique (stop-loss, take-profit, stop suiveur, stratégie) dit la règle qui l'a passé.

**Écarté :** une raison tirée des données (« acheté car le RSI… ») : ce serait inventer l'intention d'un utilisateur.

## D5 — Le résultat d'un ordre se recalcule, il n'est pas stocké

Le résultat réalisé n'est gardé que par position. L'analyse rejoue les exécutions de l'instrument dans le portefeuille, depuis sa dernière réinitialisation, au prix moyen pondéré (F-TRD-08) : réalisé pour une vente, latent au dernier prix pour un achat, frais à part (F-TRD-15). Le risque au moment de l'ordre est celui que la revue après exécution a déjà mesuré (`risk_snapshots`, RSK-04) : l'interface le relit, le module de trading n'appelle pas le module de risque (pas de dépendance circulaire entre modules).

## D6 — Reprises du lot C

- À 1 440 × 900, place fermée : l'avis tient en une ligne sans cadre ; Sens, Type, Quantité et Total tiennent dans le premier écran.
- Le badge du titre dit « Exécution simulée » (nouvelle sorte de badge, avec sa bulle) : les prix peuvent être réels, l'exécution et l'argent jamais.
- Les ordres passent hors de la grille, sur toute la largeur : le ticket collant s'arrête avant eux ; cinq colonnes au lieu de huit, plus rien n'est tronqué.
