# Densité avant (EXT-242, partie B.1)

Mesure de l'application connectée **avant** toute modification de densité, sur `main` `224b1140`, le 26/11/2026, plateforme réelle (`E2E_DENSITY=avant`, [`apps/web/e2e/density.spec.ts`](../../../apps/web/e2e/density.spec.ts)). Chaque page est ouverte avec le rôle qui la voit, à quatre tailles d'écran, la page en haut, 2,5 s après le chargement. Données brutes : [`mesure-avant.jsonl`](mesure-avant.jsonl) (124 lignes : 31 pages × 4 tailles).

Colonnes, en pixels CSS :
- **Habillage** : le haut de `main`, c'est-à-dire bandeau de transparence, barre du haut et bande des cours ;
- **En-tête** : la hauteur de l'en-tête de page (`[data-page-header]`) ;
- **Objet principal** : le haut du graphique, du tableau ou du formulaire qui répond à la question de la page ;
- **Lignes visibles** : les lignes de tableau entières dans le premier écran ;
- **Écrans** : la hauteur de la page divisée par celle de la fenêtre ;
- **Titre**, **Tableau** : les tailles de police du `h1` et d'une cellule ;
- **Ligne**, **Bouton**, **Champ** : les hauteurs d'une ligne de tableau, d'un bouton et d'un champ.

Un tiret : l'élément n'existe pas sur la page. La règle de flottaison de la demande se lit à 1 366 × 768.

## 1366 × 768

Médianes : habillage 132 px, en-tête 128 px, objet principal à 554 px, 2 écrans. Objet principal sous la ligne de flottaison : 8 page(s) sur 31 (`/markets`, `/markets/AAPL`, `/portfolios`, `/transactions`, `/my-analyses`, `/actuarial`, `/admin/statistics`, `/admin/supervision`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 132 | 84 | 342 | 0 | 3,5 | 36 | — | — | 36 | 40 |
| `/markets` | Apprenant | 132 | 132 | 854 | 0 | 3,1 | 36 | 16 | 68 | 36 | 44 |
| `/markets/AAPL` | Apprenant | 132 | 225 | 834 | 0 | 3,9 | 32 | 16 | — | 44 | 44 |
| `/trade` | Apprenant | 132 | 100 | 393 | 0 | 2,1 | 36 | 14 | 56 | 36 | 44 |
| `/portfolios` | Apprenant | 132 | 166 | 2040 | 0 | 4,9 | 36 | 16 | 39 | 36 | 44 |
| `/transactions` | Apprenant | 132 | 132 | 832 | 0 | 2 | 36 | 14 | 110 | 36 | 44 |
| `/strategies` | Apprenant | 132 | 88 | 384 | 0 | 1,8 | 36 | 14 | 57 | 36 | 40 |
| `/ai-agent` | Apprenant | 132 | 88 | 535 | 0 | 6,2 | 36 | 14 | 38 | 36 | 44 |
| `/my-analyses` | Apprenant | 132 | 88 | 797 | 0 | 2 | 36 | 14 | 72 | 36 | 44 |
| `/structuring` | Apprenant | 132 | 88 | 372 | 2 | 1,4 | 36 | 14 | 57 | 36 | — |
| `/academy` | Apprenant | 132 | 100 | 320 | 0 | 4,6 | 36 | — | — | 36 | 44 |
| `/game-room` | Apprenant | 132 | 100 | 312 | 0 | 5,1 | 36 | — | — | 36 | — |
| `/arena` | Apprenant | 132 | 100 | 368 | 0 | 1,7 | 36 | 14 | 31 | 36 | — |
| `/stress-testing` | Analyste | 132 | 100 | 368 | 0 | 3,6 | 36 | — | — | 36 | — |
| `/stress-testing/published` | Analyste | 132 | 100 | 616 | 0 | 3,9 | 36 | — | — | 36 | — |
| `/actuarial` | Analyste | 132 | 128 | 922 | 0 | 1,9 | 36 | 14 | 100 | 36 | — |
| `/academy/learners` | Formateur | 132 | 100 | 640 | 1 | 1,6 | 36 | 14 | 41 | 36 | 44 |
| `/admin/users` | Administrateur | 132 | 144 | 587 | 3 | 1,6 | 36 | 14 | 42 | 36 | 44 |
| `/admin/statistics` | Administrateur | 132 | 128 | 945 | 0 | 3,4 | 36 | 14 | 38 | 36 | 44 |
| `/admin/supervision` | Administrateur | 132 | 144 | 896 | 0 | 2,9 | 36 | 14 | 38 | 36 | — |
| `/admin/audit-log` | Administrateur | 132 | 128 | 670 | 0 | 1,7 | 36 | 14 | 60 | 36 | 44 |
| `/admin/ai-models` | Administrateur | 132 | 128 | 537 | 2 | 17,6 | 36 | 14 | 66 | 36 | — |
| `/admin/ai-data` | Administrateur | 132 | 144 | — | 0 | 2,7 | 36 | — | — | 36 | — |
| `/admin/market-data` | Administrateur | 132 | 128 | 554 | 2 | 1,6 | 36 | 14 | 82 | 36 | 44 |
| `/admin/simulation-settings` | Administrateur | 132 | 128 | 721 | 0 | 1,5 | 36 | — | — | 36 | — |
| `/admin/market-scenarios` | Administrateur | 132 | 144 | 444 | 3 | 1,3 | 36 | 14 | 82 | 36 | 44 |
| `/admin/results` | Administrateur | 132 | 128 | 484 | 5 | 1,4 | 36 | 14 | 38 | 36 | 44 |
| `/admin/players` | Administrateur | 132 | 128 | 484 | 3 | 1,4 | 36 | 14 | 57 | 36 | 44 |
| `/admin/announcements` | Administrateur | 132 | 84 | 342 | 0 | 1,4 | 36 | — | — | 36 | 44 |
| `/admin/learning-content` | Administrateur | 132 | 144 | 684 | 0 | 1,6 | 36 | 14 | 60 | 36 | 44 |
| `/admin/role-preview` | Administrateur | 132 | 139 | — | 0 | 1,5 | 36 | — | — | 36 | — |

## 1440 × 900

Médianes : habillage 132 px, en-tête 128 px, objet principal à 554 px, 1,7 écrans. Objet principal sous la ligne de flottaison : 3 page(s) sur 31 (`/portfolios`, `/actuarial`, `/admin/statistics`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 132 | 84 | 342 | 0 | 3,2 | 36 | — | — | 36 | 40 |
| `/markets` | Apprenant | 132 | 132 | 824 | 0 | 2,7 | 36 | 16 | 68 | 36 | 44 |
| `/markets/AAPL` | Apprenant | 132 | 225 | 834 | 0 | 3,5 | 32 | 16 | — | 44 | 44 |
| `/trade` | Apprenant | 132 | 100 | 393 | 0 | 1,9 | 36 | 14 | 56 | 36 | 44 |
| `/portfolios` | Apprenant | 132 | 132 | 1983 | 0 | 4,3 | 36 | 16 | 39 | 36 | 44 |
| `/transactions` | Apprenant | 132 | 132 | 832 | 0 | 1,7 | 36 | 14 | 110 | 36 | 44 |
| `/strategies` | Apprenant | 132 | 88 | 384 | 0 | 1,7 | 36 | 14 | 57 | 36 | 40 |
| `/ai-agent` | Apprenant | 132 | 88 | 535 | 0 | 5,3 | 36 | 14 | 38 | 36 | 44 |
| `/my-analyses` | Apprenant | 132 | 88 | 716 | 1 | 1,5 | 36 | 14 | 72 | 36 | 44 |
| `/structuring` | Apprenant | 132 | 88 | 372 | 2 | 1,2 | 36 | 14 | 57 | 36 | — |
| `/academy` | Apprenant | 132 | 100 | 320 | 0 | 3,2 | 36 | — | — | 36 | 44 |
| `/game-room` | Apprenant | 132 | 100 | 312 | 0 | 4 | 36 | — | — | 36 | — |
| `/arena` | Apprenant | 132 | 100 | 368 | 0 | 1,4 | 36 | 14 | 31 | 36 | — |
| `/stress-testing` | Analyste | 132 | 100 | 368 | 0 | 3 | 36 | — | — | 36 | — |
| `/stress-testing/published` | Analyste | 132 | 100 | 616 | 0 | 3,4 | 36 | — | — | 36 | — |
| `/actuarial` | Analyste | 132 | 128 | 922 | 0 | 1,6 | 36 | 14 | 100 | 36 | — |
| `/academy/learners` | Formateur | 132 | 100 | 640 | 5 | 1,3 | 36 | 14 | 41 | 36 | 44 |
| `/admin/users` | Administrateur | 132 | 144 | 587 | 6 | 1,4 | 36 | 14 | 42 | 36 | 44 |
| `/admin/statistics` | Administrateur | 132 | 128 | 945 | 0 | 2,9 | 36 | 14 | 38 | 36 | 44 |
| `/admin/supervision` | Administrateur | 132 | 144 | 874 | 0 | 2,5 | 36 | 14 | 38 | 36 | — |
| `/admin/audit-log` | Administrateur | 132 | 128 | 670 | 3 | 1,6 | 36 | 14 | 60 | 36 | 44 |
| `/admin/ai-models` | Administrateur | 132 | 128 | 537 | 4 | 15 | 36 | 14 | 66 | 36 | — |
| `/admin/ai-data` | Administrateur | 132 | 144 | — | 0 | 2,3 | 36 | — | — | 36 | — |
| `/admin/market-data` | Administrateur | 132 | 128 | 554 | 4 | 1,4 | 36 | 14 | 60 | 36 | 44 |
| `/admin/simulation-settings` | Administrateur | 132 | 128 | 721 | 0 | 1,3 | 36 | — | — | 36 | — |
| `/admin/market-scenarios` | Administrateur | 132 | 144 | 444 | 4 | 1,1 | 36 | 14 | 60 | 36 | 44 |
| `/admin/results` | Administrateur | 132 | 128 | 484 | 9 | 1,2 | 36 | 14 | 38 | 36 | 44 |
| `/admin/players` | Administrateur | 132 | 128 | 484 | 6 | 1,2 | 36 | 14 | 57 | 36 | 44 |
| `/admin/announcements` | Administrateur | 132 | 84 | 342 | 0 | 1,2 | 36 | — | — | 36 | 44 |
| `/admin/learning-content` | Administrateur | 132 | 144 | 684 | 2 | 1,4 | 36 | 14 | 60 | 36 | 44 |
| `/admin/role-preview` | Administrateur | 132 | 139 | — | 0 | 1,3 | 36 | — | — | 36 | — |

## 1280 × 720

Médianes : habillage 132 px, en-tête 128 px, objet principal à 587 px, 2,1 écrans. Objet principal sous la ligne de flottaison : 9 page(s) sur 31 (`/markets`, `/markets/AAPL`, `/portfolios`, `/transactions`, `/my-analyses`, `/actuarial`, `/admin/statistics`, `/admin/supervision`, `/admin/simulation-settings`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 132 | 84 | 342 | 0 | 3,6 | 36 | — | — | 36 | 40 |
| `/markets` | Apprenant | 132 | 166 | 905 | 0 | 3,3 | 36 | 16 | 68 | 36 | 44 |
| `/markets/AAPL` | Apprenant | 132 | 225 | 834 | 0 | 4,2 | 32 | 16 | — | 44 | 44 |
| `/trade` | Apprenant | 132 | 100 | 393 | 0 | 2,2 | 36 | 14 | 56 | 36 | 44 |
| `/portfolios` | Apprenant | 132 | 216 | 2085 | 0 | 5,2 | 36 | 16 | 39 | 36 | 44 |
| `/transactions` | Apprenant | 132 | 157 | 873 | 0 | 2,1 | 36 | 14 | 110 | 36 | 44 |
| `/strategies` | Apprenant | 132 | 88 | 409 | 0 | 1,8 | 36 | 14 | 57 | 36 | 40 |
| `/ai-agent` | Apprenant | 132 | 88 | 561 | 0 | 6,8 | 36 | 14 | 38 | 36 | 44 |
| `/my-analyses` | Apprenant | 132 | 88 | 797 | 0 | 2,2 | 36 | 14 | 86 | 36 | 44 |
| `/structuring` | Apprenant | 132 | 88 | 372 | 2 | 1,5 | 36 | 14 | 57 | 36 | — |
| `/academy` | Apprenant | 132 | 100 | 320 | 0 | 5,1 | 36 | — | — | 36 | 44 |
| `/game-room` | Apprenant | 132 | 100 | 312 | 0 | 5,8 | 36 | — | — | 36 | — |
| `/arena` | Apprenant | 132 | 100 | 368 | 0 | 1,9 | 36 | 14 | 31 | 36 | — |
| `/stress-testing` | Analyste | 132 | 100 | 368 | 0 | 3,9 | 36 | — | — | 36 | — |
| `/stress-testing/published` | Analyste | 132 | 100 | 616 | 0 | 4,2 | 36 | — | — | 36 | — |
| `/actuarial` | Analyste | 132 | 128 | 922 | 0 | 2 | 36 | 14 | 100 | 36 | — |
| `/academy/learners` | Formateur | 132 | 100 | 640 | 0 | 1,7 | 36 | 14 | 41 | 36 | 44 |
| `/admin/users` | Administrateur | 132 | 144 | 587 | 1 | 1,6 | 36 | 14 | 60 | 36 | 44 |
| `/admin/statistics` | Administrateur | 132 | 128 | 945 | 0 | 3,7 | 36 | 14 | 38 | 36 | 44 |
| `/admin/supervision` | Administrateur | 132 | 144 | 912 | 0 | 3,1 | 36 | 14 | 38 | 36 | — |
| `/admin/audit-log` | Administrateur | 132 | 134 | 676 | 0 | 1,8 | 36 | 14 | 60 | 36 | 44 |
| `/admin/ai-models` | Administrateur | 132 | 128 | 537 | 2 | 18,8 | 36 | 14 | 66 | 36 | — |
| `/admin/ai-data` | Administrateur | 132 | 144 | — | 0 | 3 | 36 | — | — | 36 | — |
| `/admin/market-data` | Administrateur | 132 | 128 | 606 | 0 | 1,7 | 36 | 14 | 82 | 36 | 44 |
| `/admin/simulation-settings` | Administrateur | 132 | 128 | 721 | 0 | 1,6 | 36 | — | — | 36 | — |
| `/admin/market-scenarios` | Administrateur | 132 | 144 | 444 | 2 | 1,4 | 36 | 14 | 103 | 36 | 44 |
| `/admin/results` | Administrateur | 132 | 128 | 484 | 4 | 1,4 | 36 | 14 | 38 | 36 | 44 |
| `/admin/players` | Administrateur | 132 | 128 | 484 | 3 | 1,4 | 36 | 14 | 57 | 36 | 44 |
| `/admin/announcements` | Administrateur | 132 | 84 | 342 | 0 | 1,5 | 36 | — | — | 36 | 44 |
| `/admin/learning-content` | Administrateur | 132 | 144 | 706 | 0 | 1,8 | 36 | 14 | 60 | 36 | 44 |
| `/admin/role-preview` | Administrateur | 132 | 139 | — | 0 | 1,6 | 36 | — | — | 36 | — |

## 390 × 844

Médianes : habillage 132 px, en-tête 151 px, objet principal à 703,5 px, 3,9 écrans. Objet principal sous la ligne de flottaison : 9 page(s) sur 31 (`/markets`, `/markets/AAPL`, `/portfolios`, `/transactions`, `/stress-testing/published`, `/admin/statistics`, `/admin/supervision`, `/admin/ai-models`, `/admin/learning-content`).

| Page | Rôle | Habillage | En-tête | Objet principal | Lignes visibles | Écrans | Titre | Tableau | Ligne | Bouton | Champ |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/dashboard` | Apprenant | 132 | 203 | 497 | 0 | 4,6 | 28 | — | — | 40 | 40 |
| `/markets` | Apprenant | 132 | 285 | 1305 | 0 | 4,5 | 28 | 16 | 76 | 40 | 44 |
| `/markets/AAPL` | Apprenant | 132 | 228 | 1011 | 0 | 6,2 | 32 | 16 | — | 44 | 44 |
| `/trade` | Apprenant | 132 | 179 | 456 | 0 | 2,9 | 28 | 14 | 56 | 32 | 44 |
| `/portfolios` | Apprenant | 132 | 289 | 3398 | 0 | 7,2 | 28 | 16 | 60 | 44 | 44 |
| `/transactions` | Apprenant | 132 | 262 | 1047 | 0 | 2,1 | 28 | 14 | 110 | 40 | — |
| `/strategies` | Apprenant | 132 | 224 | 504 | 0 | 5,4 | 28 | — | — | 52 | 40 |
| `/ai-agent` | Apprenant | 132 | 128 | 610 | 0 | 16,1 | 28 | 16 | 82 | 44 | 44 |
| `/my-analyses` | Apprenant | 132 | 96 | — | 0 | 2,9 | 28 | — | — | 40 | 44 |
| `/structuring` | Apprenant | 132 | 96 | 364 | 2 | 2 | 28 | 14 | 78 | 48 | — |
| `/academy` | Apprenant | 132 | 210 | 414 | 0 | 7 | 28 | — | — | 36 | 44 |
| `/game-room` | Apprenant | 132 | 203 | 399 | 0 | 7 | 28 | — | — | 44 | — |
| `/arena` | Apprenant | 132 | 203 | 455 | 0 | 3 | 28 | 14 | 31 | 40 | — |
| `/stress-testing` | Analyste | 132 | 256 | 508 | 0 | 6,1 | 28 | — | — | 40 | — |
| `/stress-testing/published` | Analyste | 132 | 197 | 892 | 0 | 5,5 | 28 | — | — | 40 | — |
| `/actuarial` | Analyste | 132 | 91 | — | 0 | 2,5 | 28 | — | — | 40 | — |
| `/academy/learners` | Formateur | 132 | 188 | — | 0 | 4 | 28 | — | — | 44 | 44 |
| `/admin/users` | Administrateur | 132 | 151 | 678 | 1 | 1,7 | 28 | 14 | 60 | 44 | 44 |
| `/admin/statistics` | Administrateur | 132 | 91 | 1348 | 0 | 5,3 | 28 | 14 | 60 | 40 | 44 |
| `/admin/supervision` | Administrateur | 132 | 182 | 1410 | 0 | 3,7 | 28 | 14 | 60 | 44 | — |
| `/admin/audit-log` | Administrateur | 132 | 91 | 780 | 0 | 1,8 | 28 | 14 | 60 | 44 | 44 |
| `/admin/ai-models` | Administrateur | 132 | 91 | 10384 | 0 | 23,9 | 28 | 14 | 57 | 44 | — |
| `/admin/ai-data` | Administrateur | 132 | 151 | — | 0 | 3,9 | 28 | — | — | 40 | — |
| `/admin/market-data` | Administrateur | 132 | 91 | 729 | 0 | 1,8 | 28 | 14 | 125 | 40 | 44 |
| `/admin/simulation-settings` | Administrateur | 132 | 122 | 824 | 0 | 1,7 | 28 | — | — | 40 | — |
| `/admin/market-scenarios` | Administrateur | 132 | 151 | 435 | 2 | 1,3 | 28 | 14 | 168 | 44 | 44 |
| `/admin/results` | Administrateur | 132 | 122 | — | 0 | 5,7 | 28 | — | — | 40 | 44 |
| `/admin/players` | Administrateur | 132 | 72 | — | 0 | 5,2 | 28 | — | — | 40 | 44 |
| `/admin/announcements` | Administrateur | 132 | 103 | 345 | 0 | 1,4 | 28 | — | — | 44 | 44 |
| `/admin/learning-content` | Administrateur | 132 | 132 | 1340 | 0 | 2,3 | 28 | 14 | 82 | 40 | 44 |
| `/admin/role-preview` | Administrateur | 132 | 129 | — | 0 | 2,7 | 28 | — | — | 40 | — |

