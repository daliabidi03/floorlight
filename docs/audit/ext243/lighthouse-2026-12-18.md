# Lighthouse mobile sur le candidat isolé du 18/12/2026

Lighthouse 13.5.0 sur `https://localhost:15443`, trois passages par page avec le rapport de la médiane. Seuils EXT-243 appliqués au tableau : performance ≥ 90, accessibilité 100, CLS ≤ 0,1.

| Route | Passages | Performance médiane | Accessibilité | CLS | Seuils EXT-243 |
|---|---|---:|---:|---:|---|
| `/dashboard` | 72, 99, 99 | 99 | 100 | 0,000 | Conforme |
| `/markets` | 75, 99, 99 | 99 | 100 | 0,000 | Conforme |
| `/trade` | 73, 100, 100 | 100 | 100 | 0,025 | Conforme |
| `/portfolios` | 73, 89, 89 | 89 | 100 | 0,000 | Écart |
| `/transactions` | 77, 99, 100 | 99 | 100 | 0,000 | Conforme |
| `/strategies` | 74, 100, 100 | 100 | 100 | 0,000 | Conforme |
| `/my-analyses` | 75, 100, 99 | 99 | 100 | 0,000 | Conforme |
| `/structuring` | 76, 99, 99 | 99 | 100 | 0,000 | Conforme |
| `/academy` | 77, 98, 99 | 98 | 100 | 0,001 | Conforme |
| `/game-room` | 76, 99, 98 | 98 | 100 | 0,000 | Conforme |
| `/arena` | 68, 92, 92 | 92 | 100 | 0,161 | Écart |
| `/ai-agent` | 83, 99, 99 | 99 | 100 | 0,000 | Conforme |
| `/stress-testing` | 71, 94, 95 | 94 | 100 | 0,000 | Conforme |
| `/actuarial` | 74, 99, 99 | 99 | 100 | 0,000 | Conforme |
| `/admin/users` | 81, 99, 99 | 99 | 100 | 0,000 | Conforme |
| `/admin/audit-log` | 81, 100, 99 | 99 | 100 | 0,000 | Conforme |
| `/admin/statistics` | 82, 100, 99 | 99 | 100 | 0,000 | Conforme |
| `/admin/ai-models` | 71, 88, 88 | 88 | 100 | 0,000 | Écart |
| `/` | 89, 89, 90 | 89 | 100 | 0,000 | Écart |

Quinze routes sur dix-neuf satisfont les trois seuils. Les dix-neuf rapports donnent 100 en accessibilité. Le CLS de l’Arène vient de l’apparition du bandeau de classement au-dessus des onglets après la lecture des concours. La performance des Portefeuilles (89), de Modèles IA (88) et de l’accueil (89) reste sous le seuil. Les trois rapports mettent en avant le temps de rendu du plus grand élément visible. Les traces des deux écrans authentifiés montrent aussi 364 Ko de catalogue d’instruments chargé au démarrage.

Rapports HTML et JSON et journaux des trois passages dans `/private/tmp/floorlight-ext243.uVeuVV/ext243-restants-20261218/lighthouse/`.

## Reprise sur l’image web du 19/12

| Route | Performance médiane | Accessibilité | CLS | Évolution |
|---|---:|---:|---:|---|
| `/trade` | 100 | 100 | 0,025 | Le ticket compact conserve les trois seuils. |
| `/arena` | 93 | 100 | 0,000 | Le CLS est passé de 0,161 à 0,000. |
| `/admin/ai-models` | 99 | 100 | 0,000 | Le catalogue complet est demandé à l’ouverture de la recherche. |
| `/admin/statistics` | 99 | 100 | 0,000 | La grille resserrée conserve les trois seuils. |

Les mises en veille avec couvercle fermé ont interrompu la série. L’accueil et l’Actuariat ont reçu une erreur de protocole et de connexion. Les mesures de Portefeuilles et d’Académie restent à confirmer lors d’un passage éveillé. Rapports de reprise dans `/private/tmp/floorlight-ext243.uVeuVV/ext243-validation-reprise/lighthouse/`.

## Image déployée le 19/12

| Route | Performance médiane | Accessibilité | CLS |
|---|---:|---:|---:|
| `/` | 90 | 100 | 0,000 |
| `/portfolios` | 99 | 100 | 0,000 |
| `/academy` | 99 | 100 | 0,000 |
| `/markets` | 98 | 100 | 0,000 |
| `/ai-agent` | 99 | 100 | 0,000 |
| `/stress-testing` | 93 | 100 | 0,000 |
| `/admin/statistics` | 100 | 100 | 0,000 |
| `/actuarial` | 100 | 100 | 0,000 |
| `/admin/supervision` | 99 | 100 | 0,000 |

Les neuf routes rejouées passent. Les preuves précédentes restent disponibles pour les routes préservées. Les rapports bruts sont dans `ext243-it3-20261219/lighthouse/`.

## Pages corrigées les 19 et 20/12

| Route | Passages | Performance médiane | Accessibilité | CLS |
|---|---|---:|---:|---:|
| `/game-room` | 76, 98, 99 | 98 | 100 | 0,000 |
| `/academy` | 82, 99, 99 | 99 | 100 | 0,000 |
| `/stress-testing` | 71, 91, 92 | 91 | 100 | 0,040 |
| `/admin/supervision` | 81, 100, 99 | 99 | 100 | 0,001 |
| `/dashboard` | 72, 98, 98 | 98 | 100 | 0,000 |
| `/markets/AAPL` | 74, 99, 98 | 98 | 100 | 0,000 |

Sur Supervision, la première correction des proportions a porté le CLS à 0,115. Le test Playwright a retardé les lectures de santé à 390 × 844 et reproduit des déplacements de 21,7 à 182,8 px selon la carte. La version suivante réserve la place du résumé et des états avant les réponses. Le même test observe un déplacement de 0 px pour les quatre cartes. Lighthouse confirme un CLS à 0,001 sur l’image déployée. Les rapports bruts sont dans `ext243-salle-des-jeux/lighthouse/` et `ext243-e2e-reprise-20261220/lighthouse/`.

Le tableau de bord et la fiche AAPL sont mesurés après l’audit sur la dernière image, dans `ext243-e2e-citations-20261220/lighthouse/`.
