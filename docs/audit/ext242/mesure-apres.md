# Densité après (EXT-242, partie D.2)

Mesure de l'application connectée **après** les PR #111 à #117, sur `main` `06fcc959` (la PR #117 fusionnée), le 28/11/2026 entre 16 h 17 et 16 h 25, Mac sur secteur, charge sous 4, plateforme réelle (`E2E_DENSITY=final2`, [`apps/web/e2e/density.spec.ts`](../../../apps/web/e2e/density.spec.ts)). Même protocole que [`mesure-avant.md`](mesure-avant.md) : 31 pages, le rôle qui voit chacune, 4 tailles, la page en haut, 2,5 s après le chargement.

- Données brutes : [`mesure-final2.jsonl`](mesure-final2.jsonl) (124 lignes).
- Captures WebP à 1 280, 1 366 et 390 px : [`captures/final/`](captures/final/).
- Mesures intermédiaires, une par PR : `mesure-apres-b1.jsonl` (#113), `mesure-apres-salle.jsonl` (#114), `mesure-apres-labs.jsonl` (#115), `mesure-apres-admin.jsonl` (#116), `mesure-apres.jsonl` (`main` `08602f96`), `mesure-apres-jury.jsonl` (#117 avant sa dernière correction), `mesure-final.jsonl` (tête de la PR #117 `84a2250f`, 27/11/2026).
- De `mesure-final` à `mesure-final2`, une seule page change vraiment : `/admin/statistics`, dont l'objet principal monte de 691 à 645 px à 1 366 px (une période vide dite une fois, ADR-109 D21). Le reste ne varie que par les données du jour (± 0,1 écran).

## En bref

| À 1 366 × 768 | Avant (`224b1140`) | Après (`06fcc959`) |
|---|---|---|
| Habillage (médiane) | 132 px | 96 px |
| En-tête de page (médiane) | 128 px | 80 px |
| Haut de l'objet principal (médiane) | 554 px | 426 px |
| Objet principal avant 360 px | 4 pages sur 31 | 10 pages sur 31 |
| Objet principal dans le premier écran (avant 768 px) | 21 pages | 27 pages |
| Pages de 2 écrans au plus | 17 | 17 |
| Lignes de tableau visibles au premier écran (total des 31 pages) | 21 | 52 |

| À 1 280 × 720 | Avant | Après |
|---|---|---|
| Haut de l'objet principal (médiane) | 587 px | 428 px |
| Objet principal dans le premier écran (avant 720 px) | 20 pages | 25 pages |
| Lignes de tableau visibles (total) | 14 | 34 |

Hors du premier écran :
- à 1 366 × 768 : `/portfolios` (1 939 px) ;
- à 1 280 × 720 : `/portfolios`, `/actuarial` (767 px) et `/admin/supervision` (768 px) ;
- aux deux tailles, trois pages sans objet principal mesurable :
  - `/admin/ai-data` et `/admin/role-preview`, des listes de cartes ;
  - `/academy/learners`, dont la classe est vide hors démos et essais (ADR-109 D4).

Le rapport en parle au § « Ce qui reste ouvert ».

Deux pages ont plus d'écrans qu'avant, sans perte : `/admin/audit-log` liste plus d'entrées sur la période par défaut, parce que les séries du jour en ont écrit ; `/arena` montre le concours de décembre en plus (R-09).

## Avant → après, page par page

Colonnes : haut de l'objet principal (px), lignes de tableau visibles au premier écran, hauteur de la page en écrans. Un tiret : pas d'objet principal mesurable.

### 1366 × 768

Objet principal avant 360 px : **10 pages sur 31**.

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 320 → 232 | 0 → 0 | 4,6 → 4 |
| `/academy/learners` | Formateur | 640 → — | 1 → 0 | 1,6 → 1 |
| `/actuarial` | Analyste | 922 → 767 | 0 → 0 | 1,9 → 1,6 |
| `/admin/ai-data` | Administrateur | — → — | 0 → 0 | 2,7 → 2,4 |
| `/admin/ai-models` | Administrateur | 537 → 417 | 2 → 4 | 17,6 → 15,9 |
| `/admin/announcements` | Administrateur | 342 → 282 | 0 → 0 | 1,4 → 1 |
| `/admin/audit-log` | Administrateur | 670 → 498 | 0 → 4 | 1,7 → 3,9 |
| `/admin/learning-content` | Administrateur | 684 → 536 | 0 → 3 | 1,6 → 1,4 |
| `/admin/market-data` | Administrateur | 554 → 434 | 2 → 3 | 1,6 → 1,4 |
| `/admin/market-scenarios` | Administrateur | 444 → 323 | 3 → 5 | 1,3 → 1,1 |
| `/admin/players` | Administrateur | 484 → 367 | 3 → 6 | 1,4 → 1,2 |
| `/admin/results` | Administrateur | 484 → 367 | 5 → 9 | 1,4 → 1,2 |
| `/admin/role-preview` | Administrateur | — → — | 0 → 0 | 1,5 → 1,4 |
| `/admin/simulation-settings` | Administrateur | 721 → 590 | 0 → 0 | 1,5 → 1,3 |
| `/admin/statistics` | Administrateur | 945 → 645 | 0 → 2 | 3,4 → 2,5 |
| `/admin/supervision` | Administrateur | 896 → 746 | 0 → 0 | 2,9 → 2,6 |
| `/admin/users` | Administrateur | 587 → 418 | 3 → 7 | 1,6 → 1,3 |
| `/ai-agent` | Apprenant | 535 → 439 | 0 → 0 | 6,2 → 5,7 |
| `/arena` | Apprenant | 368 → 272 | 0 → 0 | 1,7 → 2 |
| `/dashboard` | Apprenant | 342 → 290 | 0 → 0 | 3,5 → 3,3 |
| `/game-room` | Apprenant | 312 → 224 | 0 → 0 | 5,1 → 4,4 |
| `/markets` | Apprenant | 854 → 558 | 0 → 3 | 3,1 → 2,7 |
| `/markets/AAPL` | Apprenant | 834 → 557 | 0 → 0 | 3,9 → 3,2 |
| `/my-analyses` | Apprenant | 797 → 462 | 0 → 3 | 2 → 1,5 |
| `/portfolios` | Apprenant | 2040 → 1939 | 0 → 0 | 4,9 → 4,4 |
| `/strategies` | Apprenant | 384 → 291 | 0 → 0 | 1,8 → 1,6 |
| `/stress-testing` | Analyste | 368 → 306 | 0 → 0 | 3,6 → 3,6 |
| `/stress-testing/published` | Analyste | 616 → 544 | 0 → 0 | 3,9 → 3,8 |
| `/structuring` | Apprenant | 372 → 296 | 2 → 2 | 1,4 → 1,4 |
| `/trade` | Apprenant | 393 → 305 | 0 → 0 | 2,1 → 1,9 |
| `/transactions` | Apprenant | 832 → 590 | 0 → 1 | 2 → 1,6 |

### 1280 × 720

Objet principal avant 720 px : **25 pages sur 31**.

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 320 → 232 | 0 → 0 | 5,1 → 4,5 |
| `/academy/learners` | Formateur | 640 → — | 0 → 0 | 1,7 → 1 |
| `/actuarial` | Analyste | 922 → 767 | 0 → 0 | 2 → 1,7 |
| `/admin/ai-data` | Administrateur | — → — | 0 → 0 | 3 → 2,6 |
| `/admin/ai-models` | Administrateur | 537 → 417 | 2 → 2 | 18,8 → 17,2 |
| `/admin/announcements` | Administrateur | 342 → 282 | 0 → 0 | 1,5 → 1 |
| `/admin/audit-log` | Administrateur | 676 → 498 | 0 → 2 | 1,8 → 4,6 |
| `/admin/learning-content` | Administrateur | 706 → 536 | 0 → 2 | 1,8 → 1,5 |
| `/admin/market-data` | Administrateur | 606 → 478 | 0 → 2 | 1,7 → 1,5 |
| `/admin/market-scenarios` | Administrateur | 444 → 323 | 2 → 4 | 1,4 → 1,2 |
| `/admin/players` | Administrateur | 484 → 367 | 3 → 5 | 1,4 → 1,2 |
| `/admin/results` | Administrateur | 484 → 367 | 4 → 7 | 1,4 → 1,2 |
| `/admin/role-preview` | Administrateur | — → — | 0 → 0 | 1,6 → 1,5 |
| `/admin/simulation-settings` | Administrateur | 721 → 590 | 0 → 0 | 1,6 → 1,4 |
| `/admin/statistics` | Administrateur | 945 → 645 | 0 → 0 | 3,7 → 2,7 |
| `/admin/supervision` | Administrateur | 912 → 768 | 0 → 0 | 3,1 → 2,8 |
| `/admin/users` | Administrateur | 587 → 418 | 1 → 4 | 1,6 → 1,4 |
| `/ai-agent` | Apprenant | 561 → 439 | 0 → 0 | 6,8 → 6,2 |
| `/arena` | Apprenant | 368 → 272 | 0 → 0 | 1,9 → 2,3 |
| `/dashboard` | Apprenant | 342 → 290 | 0 → 0 | 3,6 → 3,4 |
| `/game-room` | Apprenant | 312 → 224 | 0 → 0 | 5,8 → 4,9 |
| `/markets` | Apprenant | 905 → 558 | 0 → 2 | 3,3 → 2,8 |
| `/markets/AAPL` | Apprenant | 834 → 557 | 0 → 0 | 4,2 → 3,4 |
| `/my-analyses` | Apprenant | 797 → 462 | 0 → 2 | 2,2 → 1,7 |
| `/portfolios` | Apprenant | 2085 → 1933 | 0 → 0 | 5,2 → 4,6 |
| `/strategies` | Apprenant | 409 → 291 | 0 → 0 | 1,8 → 1,7 |
| `/stress-testing` | Analyste | 368 → 306 | 0 → 0 | 3,9 → 3,8 |
| `/stress-testing/published` | Analyste | 616 → 544 | 0 → 0 | 4,2 → 4 |
| `/structuring` | Apprenant | 372 → 296 | 2 → 2 | 1,5 → 1,5 |
| `/trade` | Apprenant | 393 → 305 | 0 → 0 | 2,2 → 2 |
| `/transactions` | Apprenant | 873 → 630 | 0 → 0 | 2,1 → 1,8 |

### 1440 × 900

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 320 → 232 | 0 → 0 | 3,2 → 2,8 |
| `/academy/learners` | Formateur | 640 → — | 5 → 0 | 1,3 → 1 |
| `/actuarial` | Analyste | 922 → 767 | 0 → 1 | 1,6 → 1,4 |
| `/admin/ai-data` | Administrateur | — → — | 0 → 0 | 2,3 → 2 |
| `/admin/ai-models` | Administrateur | 537 → 417 | 4 → 4 | 15 → 13,6 |
| `/admin/announcements` | Administrateur | 342 → 282 | 0 → 0 | 1,2 → 1 |
| `/admin/audit-log` | Administrateur | 670 → 498 | 3 → 6 | 1,6 → 3,1 |
| `/admin/learning-content` | Administrateur | 684 → 536 | 2 → 5 | 1,4 → 1,2 |
| `/admin/market-data` | Administrateur | 554 → 434 | 4 → 6 | 1,4 → 1,3 |
| `/admin/market-scenarios` | Administrateur | 444 → 323 | 4 → 7 | 1,1 → 1 |
| `/admin/players` | Administrateur | 484 → 367 | 6 → 8 | 1,2 → 1 |
| `/admin/results` | Administrateur | 484 → 367 | 9 → 12 | 1,2 → 1 |
| `/admin/role-preview` | Administrateur | — → — | 0 → 0 | 1,3 → 1,2 |
| `/admin/simulation-settings` | Administrateur | 721 → 590 | 0 → 0 | 1,3 → 1,1 |
| `/admin/statistics` | Administrateur | 945 → 645 | 0 → 5 | 2,9 → 2,1 |
| `/admin/supervision` | Administrateur | 874 → 746 | 0 → 2 | 2,5 → 2,2 |
| `/admin/users` | Administrateur | 587 → 418 | 6 → 9 | 1,4 → 1,2 |
| `/ai-agent` | Apprenant | 535 → 439 | 0 → 0 | 5,3 → 4,8 |
| `/arena` | Apprenant | 368 → 272 | 0 → 0 | 1,4 → 1,7 |
| `/dashboard` | Apprenant | 342 → 290 | 0 → 0 | 3,2 → 3 |
| `/game-room` | Apprenant | 312 → 224 | 0 → 0 | 4 → 3,6 |
| `/markets` | Apprenant | 824 → 558 | 0 → 7 | 2,7 → 2,5 |
| `/markets/AAPL` | Apprenant | 834 → 557 | 0 → 0 | 3,5 → 2,8 |
| `/my-analyses` | Apprenant | 716 → 440 | 1 → 4 | 1,5 → 1,3 |
| `/portfolios` | Apprenant | 1983 → 1918 | 0 → 0 | 4,3 → 3,8 |
| `/strategies` | Apprenant | 384 → 291 | 0 → 0 | 1,7 → 1,5 |
| `/stress-testing` | Analyste | 368 → 306 | 0 → 0 | 3 → 3 |
| `/stress-testing/published` | Analyste | 616 → 544 | 0 → 0 | 3,4 → 3,2 |
| `/structuring` | Apprenant | 372 → 296 | 2 → 2 | 1,2 → 1,2 |
| `/trade` | Apprenant | 393 → 305 | 0 → 0 | 1,9 → 1,8 |
| `/transactions` | Apprenant | 832 → 590 | 0 → 4 | 1,7 → 1,4 |

### 390 × 844

| Page | Rôle | Objet principal avant → après | Lignes visibles avant → après | Écrans avant → après |
|---|---|---|---|---|
| `/academy` | Apprenant | 414 → 296 | 0 → 0 | 7 → 5,5 |
| `/academy/learners` | Formateur | — → — | 0 → 0 | 4 → 1,1 |
| `/actuarial` | Analyste | — → — | 0 → 0 | 2,5 → 2,3 |
| `/admin/ai-data` | Administrateur | — → — | 0 → 0 | 3,9 → 3,6 |
| `/admin/ai-models` | Administrateur | 10384 → 8105 | 0 → 0 | 23,9 → 22,3 |
| `/admin/announcements` | Administrateur | 345 → 284 | 0 → 0 | 1,4 → 1,2 |
| `/admin/audit-log` | Administrateur | 780 → 655 | 0 → 1 | 1,8 → 5,6 |
| `/admin/learning-content` | Administrateur | 1340 → 1187 | 0 → 0 | 2,3 → 2,1 |
| `/admin/market-data` | Administrateur | 729 → 600 | 0 → 1 | 1,8 → 1,6 |
| `/admin/market-scenarios` | Administrateur | 435 → 428 | 2 → 2 | 1,3 → 1,3 |
| `/admin/players` | Administrateur | — → — | 0 → 0 | 5,2 → 5,1 |
| `/admin/results` | Administrateur | — → — | 0 → 0 | 5,7 → 5,6 |
| `/admin/role-preview` | Administrateur | — → — | 0 → 0 | 2,7 → 2,5 |
| `/admin/simulation-settings` | Administrateur | 824 → 716 | 0 → 0 | 1,7 → 1,6 |
| `/admin/statistics` | Administrateur | 1348 → 1107 | 0 → 0 | 5,3 → 3,9 |
| `/admin/supervision` | Administrateur | 1410 → 1394 | 0 → 0 | 3,7 → 3,8 |
| `/admin/users` | Administrateur | 678 → 545 | 1 → 4 | 1,7 → 1,5 |
| `/ai-agent` | Apprenant | 610 → 535 | 0 → 0 | 16,1 → 14,9 |
| `/arena` | Apprenant | 455 → 304 | 0 → 0 | 3 → 3,3 |
| `/dashboard` | Apprenant | 497 → 431 | 0 → 0 | 4,6 → 4,4 |
| `/game-room` | Apprenant | 399 → 309 | 0 → 0 | 7 → 6,2 |
| `/markets` | Apprenant | 1305 → 940 | 0 → 0 | 4,5 → 4 |
| `/markets/AAPL` | Apprenant | 1011 → 783 | 0 → 0 | 6,2 → 5,3 |
| `/my-analyses` | Apprenant | — → — | 0 → 0 | 2,9 → 2,6 |
| `/portfolios` | Apprenant | 3398 → 3760 | 0 → 0 | 7,2 → 7,2 |
| `/strategies` | Apprenant | 504 → 345 | 0 → 0 | 5,4 → 5 |
| `/stress-testing` | Analyste | 508 → 381 | 0 → 0 | 6,1 → 5,8 |
| `/stress-testing/published` | Analyste | 892 → 791 | 0 → 0 | 5,5 → 5,3 |
| `/structuring` | Apprenant | 364 → 309 | 2 → 2 | 2 → 2,1 |
| `/trade` | Apprenant | 456 → 369 | 0 → 0 | 2,9 → 2,6 |
| `/transactions` | Apprenant | 1047 → 705 | 0 → 1 | 2,1 → 1,7 |


## Mesure complète après

### 1366 × 768

Médianes : habillage 96 px, en-tête 80 px, objet principal à 426 px, 1,9 écrans. Objet principal sous la ligne de flottaison : 1 page(s) sur 31 (`/portfolios`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 96 | 84 | 290 | 0 | 3,3 | 24 | — | — | 32 | 40 |
| `/markets` | Apprenant | 96 | 80 | 558 | 3 | 2,7 | 24 | 16 | 36 | 32 | 36 |
| `/markets/AAPL` | Apprenant | 96 | 90 | 557 | 0 | 3,2 | 24 | 16 | — | 36 | 36 |
| `/trade` | Apprenant | 96 | 80 | 305 | 0 | 1,9 | 24 | 14 | 36 | 32 | 36 |
| `/portfolios` | Apprenant | 96 | 149 | 1939 | 0 | 4,4 | 24 | 16 | 39 | 36 | 36 |
| `/transactions` | Apprenant | 96 | 80 | 590 | 1 | 1,6 | 24 | 14 | 41 | 32 | 36 |
| `/strategies` | Apprenant | 96 | 84 | 291 | 0 | 1,6 | 24 | 14 | 49 | 32 | 40 |
| `/ai-agent` | Apprenant | 96 | 80 | 439 | 0 | 5,7 | 24 | 14 | 26 | 32 | 36 |
| `/my-analyses` | Apprenant | 96 | 80 | 462 | 3 | 1,5 | 24 | 14 | 72 | 32 | 36 |
| `/structuring` | Apprenant | 96 | 80 | 296 | 2 | 1,4 | 24 | 14 | 57 | 32 | — |
| `/academy` | Apprenant | 96 | 80 | 232 | 0 | 4 | 24 | — | — | 32 | 36 |
| `/game-room` | Apprenant | 96 | 80 | 224 | 0 | 4,4 | 24 | — | — | 32 | — |
| `/arena` | Apprenant | 96 | 80 | 272 | 0 | 2 | 24 | 14 | 31 | 32 | — |
| `/stress-testing` | Analyste | 96 | 106 | 306 | 0 | 3,6 | 24 | — | — | 32 | 36 |
| `/stress-testing/published` | Analyste | 96 | 109 | 544 | 0 | 3,8 | 24 | — | — | 32 | — |
| `/actuarial` | Analyste | 96 | 80 | 767 | 0 | 1,6 | 24 | 14 | 84 | 32 | — |
| `/academy/learners` | Formateur | 96 | 84 | — | 0 | 1 | 24 | — | — | 36 | 36 |
| `/admin/users` | Administrateur | 96 | 84 | 418 | 7 | 1,3 | 24 | 14 | 42 | 36 | 36 |
| `/admin/statistics` | Administrateur | 96 | 80 | 645 | 2 | 2,5 | 24 | 14 | 38 | 32 | 36 |
| `/admin/supervision` | Administrateur | 96 | 84 | 746 | 0 | 2,6 | 24 | 14 | 38 | 36 | — |
| `/admin/audit-log` | Administrateur | 96 | 80 | 498 | 4 | 3,9 | 24 | 14 | 60 | 32 | 36 |
| `/admin/ai-models` | Administrateur | 96 | 80 | 417 | 4 | 15,9 | 24 | 14 | 66 | 32 | — |
| `/admin/ai-data` | Administrateur | 96 | 84 | — | 0 | 2,4 | 24 | — | — | 32 | — |
| `/admin/market-data` | Administrateur | 96 | 80 | 434 | 3 | 1,4 | 24 | 14 | 82 | 32 | 36 |
| `/admin/simulation-settings` | Administrateur | 96 | 80 | 590 | 0 | 1,3 | 24 | — | — | 32 | — |
| `/admin/market-scenarios` | Administrateur | 96 | 84 | 323 | 5 | 1,1 | 24 | 14 | 82 | 36 | 36 |
| `/admin/results` | Administrateur | 96 | 80 | 367 | 9 | 1,2 | 24 | 14 | 38 | 32 | 36 |
| `/admin/players` | Administrateur | 96 | 80 | 367 | 6 | 1,2 | 24 | 14 | 56 | 32 | 36 |
| `/admin/announcements` | Administrateur | 96 | 80 | 282 | 0 | 1 | 24 | — | — | 32 | 36 |
| `/admin/learning-content` | Administrateur | 96 | 84 | 536 | 3 | 1,4 | 24 | 14 | 56 | 32 | 36 |
| `/admin/role-preview` | Administrateur | 96 | 83 | — | 0 | 1,4 | 24 | — | — | 32 | — |

### 1440 × 900

Médianes : habillage 96 px, en-tête 80 px, objet principal à 426 px, 1,7 écrans. Objet principal sous la ligne de flottaison : 1 page(s) sur 31 (`/portfolios`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 96 | 84 | 290 | 0 | 3 | 24 | — | — | 32 | 40 |
| `/markets` | Apprenant | 96 | 80 | 558 | 7 | 2,5 | 24 | 16 | 36 | 32 | 36 |
| `/markets/AAPL` | Apprenant | 96 | 90 | 557 | 0 | 2,8 | 24 | 16 | — | 36 | 36 |
| `/trade` | Apprenant | 96 | 80 | 305 | 0 | 1,8 | 24 | 14 | 36 | 32 | 36 |
| `/portfolios` | Apprenant | 96 | 149 | 1918 | 0 | 3,8 | 24 | 16 | 39 | 36 | 36 |
| `/transactions` | Apprenant | 96 | 80 | 590 | 4 | 1,4 | 24 | 14 | 41 | 32 | 36 |
| `/strategies` | Apprenant | 96 | 84 | 291 | 0 | 1,5 | 24 | 14 | 49 | 32 | 40 |
| `/ai-agent` | Apprenant | 96 | 80 | 439 | 0 | 4,8 | 24 | 14 | 26 | 32 | 36 |
| `/my-analyses` | Apprenant | 96 | 80 | 440 | 4 | 1,3 | 24 | 14 | 72 | 32 | 36 |
| `/structuring` | Apprenant | 96 | 80 | 296 | 2 | 1,2 | 24 | 14 | 57 | 32 | — |
| `/academy` | Apprenant | 96 | 80 | 232 | 0 | 2,8 | 24 | — | — | 32 | 36 |
| `/game-room` | Apprenant | 96 | 80 | 224 | 0 | 3,6 | 24 | — | — | 32 | — |
| `/arena` | Apprenant | 96 | 80 | 272 | 0 | 1,7 | 24 | 14 | 31 | 32 | — |
| `/stress-testing` | Analyste | 96 | 106 | 306 | 0 | 3 | 24 | — | — | 32 | 36 |
| `/stress-testing/published` | Analyste | 96 | 109 | 544 | 0 | 3,2 | 24 | — | — | 32 | — |
| `/actuarial` | Analyste | 96 | 80 | 767 | 1 | 1,4 | 24 | 14 | 84 | 32 | — |
| `/academy/learners` | Formateur | 96 | 84 | — | 0 | 1 | 24 | — | — | 36 | 36 |
| `/admin/users` | Administrateur | 96 | 84 | 418 | 9 | 1,2 | 24 | 14 | 42 | 36 | 36 |
| `/admin/statistics` | Administrateur | 96 | 80 | 645 | 5 | 2,1 | 24 | 14 | 38 | 32 | 36 |
| `/admin/supervision` | Administrateur | 96 | 84 | 746 | 2 | 2,2 | 24 | 14 | 38 | 36 | — |
| `/admin/audit-log` | Administrateur | 96 | 80 | 498 | 6 | 3,1 | 24 | 14 | 60 | 32 | 36 |
| `/admin/ai-models` | Administrateur | 96 | 80 | 417 | 4 | 13,6 | 24 | 14 | 66 | 32 | — |
| `/admin/ai-data` | Administrateur | 96 | 84 | — | 0 | 2 | 24 | — | — | 32 | — |
| `/admin/market-data` | Administrateur | 96 | 80 | 434 | 6 | 1,3 | 24 | 14 | 60 | 32 | 36 |
| `/admin/simulation-settings` | Administrateur | 96 | 80 | 590 | 0 | 1,1 | 24 | — | — | 32 | — |
| `/admin/market-scenarios` | Administrateur | 96 | 84 | 323 | 7 | 1 | 24 | 14 | 60 | 36 | 36 |
| `/admin/results` | Administrateur | 96 | 80 | 367 | 12 | 1 | 24 | 14 | 38 | 32 | 36 |
| `/admin/players` | Administrateur | 96 | 80 | 367 | 8 | 1 | 24 | 14 | 56 | 32 | 36 |
| `/admin/announcements` | Administrateur | 96 | 80 | 282 | 0 | 1 | 24 | — | — | 32 | 36 |
| `/admin/learning-content` | Administrateur | 96 | 84 | 536 | 5 | 1,2 | 24 | 14 | 56 | 32 | 36 |
| `/admin/role-preview` | Administrateur | 96 | 83 | — | 0 | 1,2 | 24 | — | — | 32 | — |

### 1280 × 720

Médianes : habillage 96 px, en-tête 80 px, objet principal à 428 px, 2 écrans. Objet principal sous la ligne de flottaison : 3 page(s) sur 31 (`/portfolios`, `/actuarial`, `/admin/supervision`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 96 | 84 | 290 | 0 | 3,4 | 24 | — | — | 32 | 40 |
| `/markets` | Apprenant | 96 | 80 | 558 | 2 | 2,8 | 24 | 16 | 36 | 32 | 36 |
| `/markets/AAPL` | Apprenant | 96 | 90 | 557 | 0 | 3,4 | 24 | 16 | — | 36 | 36 |
| `/trade` | Apprenant | 96 | 80 | 305 | 0 | 2 | 24 | 14 | 36 | 32 | 36 |
| `/portfolios` | Apprenant | 96 | 149 | 1933 | 0 | 4,6 | 24 | 16 | 39 | 36 | 36 |
| `/transactions` | Apprenant | 96 | 120 | 630 | 0 | 1,8 | 24 | 14 | 41 | 32 | 36 |
| `/strategies` | Apprenant | 96 | 84 | 291 | 0 | 1,7 | 24 | 14 | 49 | 32 | 40 |
| `/ai-agent` | Apprenant | 96 | 80 | 439 | 0 | 6,2 | 24 | 14 | 26 | 32 | 36 |
| `/my-analyses` | Apprenant | 96 | 80 | 462 | 2 | 1,7 | 24 | 14 | 72 | 32 | 36 |
| `/structuring` | Apprenant | 96 | 80 | 296 | 2 | 1,5 | 24 | 14 | 57 | 32 | — |
| `/academy` | Apprenant | 96 | 80 | 232 | 0 | 4,5 | 24 | — | — | 32 | 36 |
| `/game-room` | Apprenant | 96 | 80 | 224 | 0 | 4,9 | 24 | — | — | 32 | — |
| `/arena` | Apprenant | 96 | 80 | 272 | 0 | 2,3 | 24 | 14 | 31 | 32 | — |
| `/stress-testing` | Analyste | 96 | 106 | 306 | 0 | 3,8 | 24 | — | — | 32 | 36 |
| `/stress-testing/published` | Analyste | 96 | 109 | 544 | 0 | 4 | 24 | — | — | 32 | — |
| `/actuarial` | Analyste | 96 | 80 | 767 | 0 | 1,7 | 24 | 14 | 84 | 32 | — |
| `/academy/learners` | Formateur | 96 | 84 | — | 0 | 1 | 24 | — | — | 36 | 36 |
| `/admin/users` | Administrateur | 96 | 84 | 418 | 4 | 1,4 | 24 | 14 | 60 | 36 | 36 |
| `/admin/statistics` | Administrateur | 96 | 80 | 645 | 0 | 2,7 | 24 | 14 | 38 | 32 | 36 |
| `/admin/supervision` | Administrateur | 96 | 84 | 768 | 0 | 2,8 | 24 | 14 | 38 | 36 | — |
| `/admin/audit-log` | Administrateur | 96 | 80 | 498 | 2 | 4,6 | 24 | 14 | 60 | 32 | 36 |
| `/admin/ai-models` | Administrateur | 96 | 80 | 417 | 2 | 17,2 | 24 | 14 | 111 | 32 | — |
| `/admin/ai-data` | Administrateur | 96 | 84 | — | 0 | 2,6 | 24 | — | — | 32 | — |
| `/admin/market-data` | Administrateur | 96 | 80 | 478 | 2 | 1,5 | 24 | 14 | 82 | 32 | 36 |
| `/admin/simulation-settings` | Administrateur | 96 | 80 | 590 | 0 | 1,4 | 24 | — | — | 32 | — |
| `/admin/market-scenarios` | Administrateur | 96 | 84 | 323 | 4 | 1,2 | 24 | 14 | 103 | 36 | 36 |
| `/admin/results` | Administrateur | 96 | 80 | 367 | 7 | 1,2 | 24 | 14 | 38 | 32 | 36 |
| `/admin/players` | Administrateur | 96 | 80 | 367 | 5 | 1,2 | 24 | 14 | 56 | 32 | 36 |
| `/admin/announcements` | Administrateur | 96 | 80 | 282 | 0 | 1 | 24 | — | — | 32 | 36 |
| `/admin/learning-content` | Administrateur | 96 | 84 | 536 | 2 | 1,5 | 24 | 14 | 60 | 32 | 36 |
| `/admin/role-preview` | Administrateur | 96 | 83 | — | 0 | 1,5 | 24 | — | — | 32 | — |

### 390 × 844

Médianes : habillage 96 px, en-tête 133 px, objet principal à 572 px, 3,8 écrans. Objet principal sous la ligne de flottaison : 6 page(s) sur 31 (`/markets`, `/portfolios`, `/admin/statistics`, `/admin/supervision`, `/admin/ai-models`, `/admin/learning-content`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 96 | 189 | 431 | 0 | 4,4 | 24 | — | — | 32 | 40 |
| `/markets` | Apprenant | 96 | 206 | 940 | 0 | 4 | 24 | 16 | 76 | 32 | 36 |
| `/markets/AAPL` | Apprenant | 96 | 184 | 783 | 0 | 5,3 | 24 | 16 | — | 36 | 36 |
| `/trade` | Apprenant | 96 | 152 | 369 | 0 | 2,6 | 24 | 14 | 36 | 32 | 36 |
| `/portfolios` | Apprenant | 96 | 229 | 3760 | 0 | 7,2 | 24 | 16 | 39 | 36 | 36 |
| `/transactions` | Apprenant | 96 | 222 | 705 | 1 | 1,7 | 24 | 14 | 41 | 32 | — |
| `/strategies` | Apprenant | 96 | 145 | 345 | 0 | 5 | 24 | — | — | 52 | 40 |
| `/ai-agent` | Apprenant | 96 | 133 | 535 | 0 | 14,9 | 24 | 16 | 60 | 44 | 36 |
| `/my-analyses` | Apprenant | 96 | 101 | — | 0 | 2,6 | 24 | — | — | 32 | 36 |
| `/structuring` | Apprenant | 96 | 101 | 309 | 2 | 2,1 | 24 | 14 | 78 | 48 | — |
| `/academy` | Apprenant | 96 | 152 | 296 | 0 | 5,5 | 24 | — | — | 36 | 36 |
| `/game-room` | Apprenant | 96 | 173 | 309 | 0 | 6,2 | 24 | — | — | 36 | — |
| `/arena` | Apprenant | 96 | 120 | 304 | 0 | 3,3 | 24 | 14 | 31 | 32 | — |
| `/stress-testing` | Analyste | 96 | 189 | 381 | 0 | 5,8 | 24 | — | — | 32 | 36 |
| `/stress-testing/published` | Analyste | 96 | 198 | 791 | 0 | 5,3 | 24 | — | — | 32 | — |
| `/actuarial` | Analyste | 96 | 101 | — | 0 | 2,3 | 24 | — | — | 32 | — |
| `/academy/learners` | Formateur | 96 | 124 | — | 0 | 1,1 | 24 | — | — | 36 | 36 |
| `/admin/users` | Administrateur | 96 | 134 | 545 | 4 | 1,5 | 24 | 14 | 60 | 36 | 36 |
| `/admin/statistics` | Administrateur | 96 | 101 | 1107 | 0 | 3,9 | 24 | 14 | 60 | 32 | 36 |
| `/admin/supervision` | Administrateur | 96 | 145 | 1394 | 0 | 3,8 | 24 | 14 | 60 | 36 | — |
| `/admin/audit-log` | Administrateur | 96 | 101 | 655 | 1 | 5,6 | 24 | 14 | 82 | 36 | 36 |
| `/admin/ai-models` | Administrateur | 96 | 101 | 8105 | 0 | 22,3 | 24 | 14 | 49 | 36 | — |
| `/admin/ai-data` | Administrateur | 96 | 105 | — | 0 | 3,6 | 24 | — | — | 32 | — |
| `/admin/market-data` | Administrateur | 96 | 101 | 600 | 1 | 1,6 | 24 | 14 | 125 | 32 | 36 |
| `/admin/simulation-settings` | Administrateur | 96 | 90 | 716 | 0 | 1,6 | 24 | — | — | 32 | — |
| `/admin/market-scenarios` | Administrateur | 96 | 145 | 428 | 2 | 1,3 | 24 | 14 | 168 | 36 | 36 |
| `/admin/results` | Administrateur | 96 | 101 | — | 0 | 5,6 | 24 | — | — | 32 | 36 |
| `/admin/players` | Administrateur | 96 | 90 | — | 0 | 5,1 | 24 | — | — | 32 | 36 |
| `/admin/announcements` | Administrateur | 96 | 90 | 284 | 0 | 1,2 | 24 | — | — | 36 | 36 |
| `/admin/learning-content` | Administrateur | 96 | 134 | 1187 | 0 | 2,1 | 24 | 14 | 82 | 32 | 36 |
| `/admin/role-preview` | Administrateur | 96 | 104 | — | 0 | 2,5 | 24 | — | — | 32 | — |

