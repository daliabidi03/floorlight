# Densité après EXT-243

## Mesure exacte des pages longues les 19 et 20/12/2026

Chromium, à 1 366 × 768, après connexion et chargement des données. La limite est de 1 536 px de hauteur de document dans l’état initial des volets.

| Vue | Avant | Après | Écart sous la limite |
|---|---:|---:|---:|
| Fiche AAPL | 1 903 px | 1 401 px | 135 px |
| Agent IA | 2 413 px | 1 377 px | 159 px |
| Académie | 2 768 px | 1 510 px | 26 px |
| Stress testing | 2 646 px | 1 485 px | 51 px |
| Supervision | 1 611 px | 1 164 px | 372 px |
| Salle des jeux | 1 550 px | 1 518 px | 18 px |

La précision au pixel a révélé l’écart de la Salle des jeux, que l’ancien relevé affichait à 2,0 écrans après arrondi. Les 31 pages tiennent désormais en deux écrans à 1 366 × 768. L’objet principal commence dans le premier écran sur les 31 pages aux quatre tailles. À 1 366 × 768, 30 objets principaux commencent avant 360 px. [Mesures consolidées](mesure-2026-12-20-densite.jsonl) · [Captures à 1 280 et 1 366](captures-2026-12-20-densite/)

Le relevé consolide les mesures des cinq vues ajustées, de la Salle des jeux et des routes préservées. La hauteur exacte est disponible pour les six vues proches du seuil ou précédemment au-delà. Les autres routes étaient sous deux écrans avec une marge supérieure à l’arrondi.

## Relevé consolidé de la version déployée le 19/12/2026

Les [124 mesures](mesure-2026-12-19-deployee.jsonl) réunissent le relevé précédent pour les pages préservées et la reprise ciblée du dernier build pour les dix routes affectées.

| Taille | Objet principal au premier écran | Objet principal avant 360 px | Pages sur deux écrans au plus |
|---|---:|---:|---:|
| 1 366 × 768 | 31/31 | 30/31 | 26/31 |
| 1 280 × 720 | 31/31 | 30/31 | 24/31 |
| 1 440 × 900 | 31/31 | 30/31 | 28/31 |
| 390 × 844 | 31/31 | 16/31 | 10/31 |

À 1 366 × 768, cinq pages dépassent deux écrans. Fiche AAPL 2,5, Agent IA 3,1, Académie 3,6, Stress testing 3,6 et Supervision 2,1. Marchés, Portefeuilles et Statistiques passent à 1,7, 1,4 et 1,7 écran respectivement.

## Validation réelle du 18/12/2026

La reprise sur `floorlight-ext243`, avec le correctif de l'état vide de « Stress tests publiés », a produit [124 relevés](mesure-2026-12-18.jsonl), quatre parcours Playwright réussis et une garde de provenance à 0.

| Taille | Objet principal au premier écran | Objet principal avant 360 px | Médiane de l'objet principal | Pages sur deux écrans au plus |
|---|---:|---:|---:|---:|
| 1 366 × 768 | 31/31 | 30/31 | 296 px | 23/31 |
| 1 280 × 720 | 31/31 | 30/31 | 296 px | 21/31 |
| 1 440 × 900 | 31/31 | 30/31 | 296 px | 23/31 |
| 390 × 844 | 31/31 | 16/31 | 356 px | 11/31 |

À 1 366 × 768, l'état vide de « Stress tests publiés » commence à 227 px. Huit pages dépassent deux écrans à cette taille : Marchés, fiche AAPL, Portefeuilles, Agent IA, Académie, Stress testing, Statistiques et Supervision.

## Mesure du 16/12/2026

Mesure de l’application connectée sur la pile locale finale le 16/12/2026, de 13 h 04 à 13 h 11, Mac sur secteur et charge sous 4, branche `integration/ext243-reprise` (`a9a30ef3` plus les correctifs de la reprise), avec `apps/web/e2e/density.spec.ts` à la demande (`E2E_DENSITY=apres`, `E2E_DENSITY_OUTPUT=docs/audit/ext243/mesure-apres.jsonl`). Même protocole que la mesure EXT-242 : 31 pages, chacune avec le rôle qui la voit, quatre tailles, page en haut, 2,5 s après le chargement.

- Données brutes : [`mesure-apres.jsonl`](mesure-apres.jsonl), 124 lignes.
- Avant : [`mesure-final2.jsonl`](../ext242/mesure-final2.jsonl), mesure de l’application connectée sur `main` `06fcc959` le 28/11/2026, 124 lignes.
- Captures de contrôle : `apps/web/test-results/densite/apres/` (hors dépôt).
- Résultat de la série : **4 tests réussis**, garde de provenance à 0.

## En bref

| Mesure | Avant (`06fcc959`) | Après (reprise EXT-243) |
|---|---|---|
| **1 366 × 768** | | |
| Haut de l’objet principal (médiane) | 80 px d’en-tête · 426 px | 80 px d’en-tête · 301 px |
| Objet principal sous 360 px | 10/31 | 29/31 |
| Objet principal visible au premier écran | 27/31 | 30/31 |
| Pages de 2 écrans au plus | 17/31 | 23/31 |
| Lignes de tableau visibles (total) | 52 | 51 |
| **1 280 × 720** | | |
| Haut de l’objet principal (médiane) | 80 px d’en-tête · 428 px | 80 px d’en-tête · 301 px |
| Objet principal sous 360 px | 10/31 | 29/31 |
| Objet principal visible au premier écran | 25/31 | 30/31 |
| Pages de 2 écrans au plus | 16/31 | 21/31 |
| Lignes de tableau visibles (total) | 34 | 38 |
| **1 440 × 900** | | |
| Haut de l’objet principal (médiane) | 80 px d’en-tête · 426 px | 80 px d’en-tête · 301 px |
| Objet principal sous 360 px | 10/31 | 29/31 |
| Objet principal visible au premier écran | 27/31 | 30/31 |
| Pages de 2 écrans au plus | 18/31 | 23/31 |
| Lignes de tableau visibles (total) | 82 | 78 |
| **390 × 844** | | |
| Haut de l’objet principal (médiane) | 133 px d’en-tête · 572 px | 124 px d’en-tête · 358 px |
| Objet principal sous 360 px | 6/31 | 15/31 |
| Objet principal visible au premier écran | 18/31 | 30/31 |
| Pages de 2 écrans au plus | 7/31 | 11/31 |
| Lignes de tableau visibles (total) | 11 | 14 |

## Avant → après, page par page

Colonnes : haut de l’objet principal (px), lignes de tableau visibles au premier écran, hauteur de la page en écrans. Un tiret signale l’absence de mesure de l’objet principal (liste de cartes ou classe vide).

### 1 366 × 768

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 232 → 232 | 0 → 0 | 4 → 4 |
| `/academy/learners` | Formateur | — → 347 | 0 → 0 | 1 → 1 |
| `/actuarial` | Analyste | 767 → 336 | 0 → 1 | 1.6 → 1.1 |
| `/admin/ai-data` | Administrateur | — → 285 | 0 → 0 | 2.4 → 1.9 |
| `/admin/ai-models` | Administrateur | 417 → 330 | 4 → 0 | 15.9 → 1 |
| `/admin/announcements` | Administrateur | 282 → 282 | 0 → 0 | 1 → 1 |
| `/admin/audit-log` | Administrateur | 498 → 318 | 4 → 5 | 3.9 → 1.3 |
| `/admin/learning-content` | Administrateur | 536 → 228 | 3 → 3 | 1.4 → 1.4 |
| `/admin/market-data` | Administrateur | 434 → 272 | 3 → 3 | 1.4 → 1.4 |
| `/admin/market-scenarios` | Administrateur | 323 → 323 | 5 → 5 | 1.1 → 1.1 |
| `/admin/players` | Administrateur | 367 → 224 | 6 → 6 | 1.2 → 1.2 |
| `/admin/results` | Administrateur | 367 → 224 | 9 → 9 | 1.2 → 1.2 |
| `/admin/role-preview` | Administrateur | — → 343 | 0 → 0 | 1.4 → 1.5 |
| `/admin/simulation-settings` | Administrateur | 590 → 272 | 0 → 0 | 1.3 → 1 |
| `/admin/statistics` | Administrateur | 645 → 349 | 2 → 2 | 2.5 → 2.5 |
| `/admin/supervision` | Administrateur | 746 → 285 | 0 → 0 | 2.6 → 2.7 |
| `/admin/users` | Administrateur | 418 → 276 | 7 → 8 | 1.3 → 1.1 |
| `/ai-agent` | Apprenant | 439 → 287 | 0 → 0 | 5.7 → 3.1 |
| `/arena` | Apprenant | 272 → 224 | 0 → 0 | 2 → 1.3 |
| `/dashboard` | Apprenant | 290 → 194 | 0 → 0 | 3.3 → 1.4 |
| `/game-room` | Apprenant | 224 → 224 | 0 → 0 | 4.4 → 2 |
| `/markets` | Apprenant | 558 → 314 | 3 → 3 | 2.7 → 2.6 |
| `/markets/AAPL` | Apprenant | 557 → 339 | 0 → 0 | 3.2 → 3.2 |
| `/my-analyses` | Apprenant | 462 → 355 | 3 → 1 | 1.5 → 1.5 |
| `/portfolios` | Apprenant | 1939 → 381 | 0 → 1 | 4.4 → 3 |
| `/strategies` | Apprenant | 291 → 311 | 0 → 0 | 1.6 → 1.7 |
| `/stress-testing` | Analyste | 306 → 306 | 0 → 0 | 3.6 → 3.4 |
| `/stress-testing/published` | Analyste | 544 → — | 0 → 0 | 3.8 → 1.4 |
| `/structuring` | Apprenant | 296 → 307 | 2 → 1 | 1.4 → 1.4 |
| `/trade` | Apprenant | 305 → 296 | 0 → 0 | 1.9 → 1.9 |
| `/transactions` | Apprenant | 590 → 308 | 1 → 3 | 1.6 → 1.5 |

### 1 280 × 720

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 232 → 232 | 0 → 0 | 4.5 → 4.4 |
| `/academy/learners` | Formateur | — → 347 | 0 → 0 | 1 → 1 |
| `/actuarial` | Analyste | 767 → 336 | 0 → 1 | 1.7 → 1.2 |
| `/admin/ai-data` | Administrateur | — → 285 | 0 → 0 | 2.6 → 2.2 |
| `/admin/ai-models` | Administrateur | 417 → 330 | 2 → 0 | 17.2 → 1.1 |
| `/admin/announcements` | Administrateur | 282 → 282 | 0 → 0 | 1 → 1 |
| `/admin/audit-log` | Administrateur | 498 → 318 | 2 → 4 | 4.6 → 1.4 |
| `/admin/learning-content` | Administrateur | 536 → 228 | 2 → 2 | 1.5 → 1.5 |
| `/admin/market-data` | Administrateur | 478 → 272 | 2 → 2 | 1.5 → 1.4 |
| `/admin/market-scenarios` | Administrateur | 323 → 323 | 4 → 4 | 1.2 → 1.2 |
| `/admin/players` | Administrateur | 367 → 224 | 5 → 5 | 1.2 → 1.2 |
| `/admin/results` | Administrateur | 367 → 224 | 7 → 7 | 1.2 → 1.2 |
| `/admin/role-preview` | Administrateur | — → 343 | 0 → 0 | 1.5 → 1.7 |
| `/admin/simulation-settings` | Administrateur | 590 → 272 | 0 → 0 | 1.4 → 1.1 |
| `/admin/statistics` | Administrateur | 645 → 349 | 0 → 0 | 2.7 → 2.7 |
| `/admin/supervision` | Administrateur | 768 → 285 | 0 → 0 | 2.8 → 2.9 |
| `/admin/users` | Administrateur | 418 → 276 | 4 → 7 | 1.4 → 1.2 |
| `/ai-agent` | Apprenant | 439 → 287 | 0 → 0 | 6.2 → 3.4 |
| `/arena` | Apprenant | 272 → 224 | 0 → 0 | 2.3 → 1.4 |
| `/dashboard` | Apprenant | 290 → 194 | 0 → 0 | 3.4 → 1.6 |
| `/game-room` | Apprenant | 224 → 224 | 0 → 0 | 4.9 → 2.3 |
| `/markets` | Apprenant | 558 → 314 | 2 → 2 | 2.8 → 2.7 |
| `/markets/AAPL` | Apprenant | 557 → 339 | 0 → 0 | 3.4 → 3.4 |
| `/my-analyses` | Apprenant | 462 → 355 | 2 → 1 | 1.7 → 1.6 |
| `/portfolios` | Apprenant | 1933 → 381 | 0 → 1 | 4.6 → 3.1 |
| `/strategies` | Apprenant | 291 → 311 | 0 → 0 | 1.7 → 1.7 |
| `/stress-testing` | Analyste | 306 → 306 | 0 → 0 | 3.8 → 3.6 |
| `/stress-testing/published` | Analyste | 544 → — | 0 → 0 | 4 → 1.5 |
| `/structuring` | Apprenant | 296 → 307 | 2 → 1 | 1.5 → 1.5 |
| `/trade` | Apprenant | 305 → 296 | 0 → 0 | 2 → 2 |
| `/transactions` | Apprenant | 630 → 348 | 0 → 1 | 1.8 → 1.7 |

### 1 440 × 900

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 232 → 232 | 0 → 0 | 2.8 → 2.8 |
| `/academy/learners` | Formateur | — → 347 | 0 → 0 | 1 → 1 |
| `/actuarial` | Analyste | 767 → 336 | 1 → 1 | 1.4 → 1 |
| `/admin/ai-data` | Administrateur | — → 285 | 0 → 0 | 2 → 1.5 |
| `/admin/ai-models` | Administrateur | 417 → 330 | 4 → 0 | 13.6 → 1 |
| `/admin/announcements` | Administrateur | 282 → 282 | 0 → 0 | 1 → 1 |
| `/admin/audit-log` | Administrateur | 498 → 318 | 6 → 7 | 3.1 → 1.2 |
| `/admin/learning-content` | Administrateur | 536 → 228 | 5 → 5 | 1.2 → 1.2 |
| `/admin/market-data` | Administrateur | 434 → 272 | 6 → 6 | 1.3 → 1.3 |
| `/admin/market-scenarios` | Administrateur | 323 → 323 | 7 → 7 | 1 → 1 |
| `/admin/players` | Administrateur | 367 → 224 | 8 → 8 | 1 → 1 |
| `/admin/results` | Administrateur | 367 → 224 | 12 → 12 | 1 → 1 |
| `/admin/role-preview` | Administrateur | — → 343 | 0 → 0 | 1.2 → 1.2 |
| `/admin/simulation-settings` | Administrateur | 590 → 272 | 0 → 0 | 1.1 → 1 |
| `/admin/statistics` | Administrateur | 645 → 349 | 5 → 5 | 2.1 → 2.1 |
| `/admin/supervision` | Administrateur | 746 → 285 | 2 → 2 | 2.2 → 2.3 |
| `/admin/users` | Administrateur | 418 → 276 | 9 → 8 | 1.2 → 1 |
| `/ai-agent` | Apprenant | 439 → 287 | 0 → 0 | 4.8 → 2.6 |
| `/arena` | Apprenant | 272 → 224 | 0 → 0 | 1.7 → 1.1 |
| `/dashboard` | Apprenant | 290 → 194 | 0 → 0 | 3 → 1.2 |
| `/game-room` | Apprenant | 224 → 224 | 0 → 0 | 3.6 → 1.7 |
| `/markets` | Apprenant | 558 → 314 | 7 → 7 | 2.5 → 2.4 |
| `/markets/AAPL` | Apprenant | 557 → 339 | 0 → 0 | 2.8 → 2.8 |
| `/my-analyses` | Apprenant | 440 → 355 | 4 → 2 | 1.3 → 1.3 |
| `/portfolios` | Apprenant | 1918 → 381 | 0 → 1 | 3.8 → 2.7 |
| `/strategies` | Apprenant | 291 → 311 | 0 → 0 | 1.5 → 1.6 |
| `/stress-testing` | Analyste | 306 → 306 | 0 → 0 | 3 → 2.9 |
| `/stress-testing/published` | Analyste | 544 → — | 0 → 0 | 3.2 → 1.2 |
| `/structuring` | Apprenant | 296 → 307 | 2 → 1 | 1.2 → 1.2 |
| `/trade` | Apprenant | 305 → 296 | 0 → 0 | 1.8 → 1.8 |
| `/transactions` | Apprenant | 590 → 308 | 4 → 6 | 1.4 → 1.3 |

### 390 × 844

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 296 → 296 | 0 → 0 | 5.5 → 5.5 |
| `/academy/learners` | Formateur | — → 379 | 0 → 0 | 1.1 → 1.1 |
| `/actuarial` | Analyste | — → 327 | 0 → 0 | 2.3 → 1.6 |
| `/admin/ai-data` | Administrateur | — → 299 | 0 → 0 | 3.6 → 3.5 |
| `/admin/ai-models` | Administrateur | 8105 → 321 | 0 → 0 | 22.3 → 1.1 |
| `/admin/announcements` | Administrateur | 284 → 274 | 0 → 0 | 1.2 → 1.3 |
| `/admin/audit-log` | Administrateur | 655 → 369 | 1 → 3 | 5.6 → 1.6 |
| `/admin/learning-content` | Administrateur | 1187 → 260 | 0 → 0 | 2.1 → 2.1 |
| `/admin/market-data` | Administrateur | 600 → 285 | 1 → 1 | 1.6 → 1.6 |
| `/admin/market-scenarios` | Administrateur | 428 → 407 | 2 → 2 | 1.3 → 1.3 |
| `/admin/players` | Administrateur | — → 216 | 0 → 0 | 5.1 → 4.2 |
| `/admin/results` | Administrateur | — → 216 | 0 → 0 | 5.6 → 4.5 |
| `/admin/role-preview` | Administrateur | — → 356 | 0 → 0 | 2.5 → 2.7 |
| `/admin/simulation-settings` | Administrateur | 716 → 264 | 0 → 0 | 1.6 → 1.6 |
| `/admin/statistics` | Administrateur | 1107 → 417 | 0 → 0 | 3.9 → 3.9 |
| `/admin/supervision` | Administrateur | 1394 → 361 | 0 → 0 | 3.8 → 3.8 |
| `/admin/users` | Administrateur | 545 → 308 | 4 → 6 | 1.5 → 1.3 |
| `/ai-agent` | Apprenant | 535 → 401 | 0 → 0 | 14.9 → 5.8 |
| `/arena` | Apprenant | 304 → 256 | 0 → 0 | 3.3 → 2.4 |
| `/dashboard` | Apprenant | 431 → 247 | 0 → 0 | 4.4 → 3 |
| `/game-room` | Apprenant | 309 → 309 | 0 → 0 | 6.2 → 3.1 |
| `/markets` | Apprenant | 940 → 620 | 0 → 0 | 4 → 3.9 |
| `/markets/AAPL` | Apprenant | 783 → 455 | 0 → 0 | 5.3 → 5.3 |
| `/my-analyses` | Apprenant | — → 438 | 0 → 0 | 2.6 → 2.5 |
| `/portfolios` | Apprenant | 3760 → 544 | 0 → 0 | 7.2 → 4.5 |
| `/strategies` | Apprenant | 345 → 434 | 0 → 0 | 5 → 4.8 |
| `/stress-testing` | Analyste | 381 → 381 | 0 → 0 | 5.8 → 5.5 |
| `/stress-testing/published` | Analyste | 791 → — | 0 → 0 | 5.3 → 1.6 |
| `/structuring` | Apprenant | 309 → 421 | 2 → 1 | 2.1 → 2.2 |
| `/trade` | Apprenant | 369 → 373 | 0 → 0 | 2.6 → 2.8 |
| `/transactions` | Apprenant | 705 → 501 | 1 → 1 | 1.7 → 1.7 |

## Lecture

- Les deux mesures ont été prises dans les mêmes conditions de données et de protocole ; la médiane de l’objet principal passe de 426 à 301 px à 1 366 × 768, de 428,5 à 301 px à 1 280 × 720 et de 572,5 à 358,5 px à 390 × 844.
- Les hausses les plus fortes sont `/portfolios` (1 939 → 381 px), `/admin/supervision` (746 → 285 px), `/actuarial` (767 → 336 px), `/admin/ai-models` (8105 → 321 px à 390 px) et `/admin/statistics`.
- Dans le JSONL du 16/12, seul l'état vide de `/stress-testing/published` est sans objet principal mesurable. L'objet de `/academy/learners` commence à 347 px à 1 366 × 768. Le 17/12, Chromium a mesuré la carte vide de « Stress tests publiés » entre 199 et 446 px à cette taille après correction, avec les réponses simulées de l'analyste. La série réelle reste à confirmer.
- À 1 366 × 768, huit pages dépassent deux écrans dans la mesure du 16/12. À 1 280 × 720, `/academy` atteint 4,4 écrans et `/portfolios` 3,1. À 390 px, `/admin/ai-models` passe de 22,3 à 1,1 écran.
