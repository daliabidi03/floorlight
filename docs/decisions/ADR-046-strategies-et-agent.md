# ADR-046 — Stratégies expliquées, face à l'incertitude, agent expliqué

- **Statut :** accepté le 08/11/2026 (lot 6, décisions prises en autonomie, à relire par l'utilisateur).
- **Exigences :** EXT-32 à EXT-36.
- **Documents liés :** [ADR-040](ADR-040-fonctionnalites-originales.md) (robustesse, EXT-14 et EXT-15), `docs/formules.md` F-STR-09 à F-STR-12, F-EXT-13 à F-EXT-17.

## D1 — Un doublon, ce sont des règles identiques

Deux stratégies sont des doublons quand leurs règles sont identiques, quel que soit leur nom : même modèle et mêmes réglages, ou même stratégie construite. Le serveur les refuse (`DUPLICATE_STRATEGY`), le formulaire aussi, et la bibliothèque ne propose pas une copie identique d'une stratégie déjà choisie. Une seconde copie reste possible avec d'autres réglages : c'est ainsi qu'on compare deux réglages.

## D2 — Un historique trop court est dit avant le lancement

L'historique d'un instrument donne son nombre de séances. Un backtest en demande 20 (comme le serveur), l'agent 554 (50 séances de mise en route des indicateurs, une année d'apprentissage, une année jamais vue, comme ai-service). Le seuil de l'agent est recopié dans l'interface avec sa justification ; s'il changeait dans ai-service, le serveur refuserait toujours l'entraînement, avec son propre message.

## D3 — Le rapport expliqué est calculé, jamais rédigé

Chaque phrase du rapport vient d'un calcul testé sur un exemple à la main : positions au coût moyen, mois décisifs, frais, plus forte baisse, conclusion par une règle écrite (F-STR-09 à F-STR-12). La conclusion compare toujours à l'achat-conservation du même backtest et finit par « Sur le passé seulement ».

## D4 — Le verdict face à l'incertitude suit quatre critères écrits

Probabilité de perte ≤ 40 % sur 300 histoires, au moins la moitié des sous-périodes gagnantes, rendement positif avec des frais doublés, réglages voisins (±25 %) positifs. Ces seuils sont des choix pédagogiques, à valider par l'encadrant ; ils sont affichés avec chaque verdict.

**Écarté :** un score unique pondéré, plus difficile à expliquer qu'une liste de critères remplis ou non.

## D5 — La bulle ⓘ sur « Simulé » seulement

« Simulé » est l'étiquette qui revient partout et qui change le sens d'un chiffre : elle porte une bulle ⓘ, utilisable au clavier. Les autres étiquettes gardent leur définition au survol, pour ne pas ajouter un arrêt de tabulation à chaque ligne des tableaux. La variante compacte (bandeau des cotations) mène à la fiche, où l'étiquette complète a sa bulle.
