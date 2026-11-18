# Requêtes par page — mesure avant / après (18/11/2026)

Demande : [`docs/demandes/2026-11-18-requetes-par-page.md`](../demandes/2026-11-18-requetes-par-page.md). Décision : [ADR-094](../decisions/ADR-094-requetes-par-page.md). Exigences : NFR-01, SEC-06.

## Méthode

- **Script** : `task requests:measure -- <sortie.jsonl> <rôle>` ([`infra/scripts/measure-requests.mjs`](../../infra/scripts/measure-requests.mjs)), sur la plateforme réelle (`https://localhost:5443`), avec les quatre comptes de démonstration, en Chromium (Playwright), à 1 440 × 900.
- **Ce qui est compté** : les requêtes vers `/api/` qui partent vraiment sur le réseau, lues par le protocole de Chrome. Celles servies par le cache du navigateur sont mises à part.
  - **Avec jeton** : le quota du compte, 20 par seconde, rafale de 80 (ADR-005 §9).
  - **Sans jeton** : le renouvellement de session et les logos, comptés par adresse IP.
- **Premier chargement** : l'adresse tapée, page entière rechargée.
  - « Premier écran » : ce qui part avant tout défilement.
  - « Page entière » : ce qui part après un défilement jusqu'en bas.
- **Par le menu** : un clic dans la barre latérale, depuis l'écran précédent de la liste.
- Une pause de 2,5 s sépare deux mesures, le temps que le seau du compte se remplisse.
- **Mesures brutes** : [`requetes-par-page/avant.jsonl`](requetes-par-page/avant.jsonl), une ligne par mesure, avec la liste des requêtes.

## Avant (18/11, 11 h, `main` 9be5f0cc en ligne)

Requêtes **avec jeton**. En gras : au-delà de l'objectif de 15.

### Apprenant

Connexion puis tableau de bord : **30**.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | **29** | 29 | 0 | 0 |
| `/markets` | 13 | 25 | 15 | 524 |
| `/trade` | 14 | 14 | 1 | 0 |
| `/portfolios` | **16** | 16 | 5 | 0 |
| `/transactions` | 13 | 13 | 1 | 0 |
| `/strategies` | 14 | 14 | 3 | 0 |
| `/ai-agent` | 14 | 14 | 2 | 0 |
| `/my-analyses` | **21** | 21 | 9 | 0 |
| `/structuring` | 12 | 12 | 1 | 0 |
| `/academy` | 14 | 14 | 3 | 0 |
| `/game-room` | 12 | 12 | 1 | 0 |
| `/arena` | 13 | 13 | 2 | 0 |
| `/stress-testing/published` | 13 | 13 | 3 | 0 |

### Formateur

Connexion puis tableau de bord : **23**.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | **21** | 21 | 0 | 0 |
| `/markets` | 13 | 25 | 15 | 486 |
| `/structuring` | 12 | 12 | 1 | 0 |
| `/academy` | 14 | 14 | 3 | 0 |
| `/arena` | 13 | 13 | 2 | 0 |
| `/academy/learners` | 12 | 12 | 1 | 0 |
| `/stress-testing/published` | 13 | 13 | 2 | 0 |
| `/admin/learning-content` | 13 | 13 | 2 | 0 |
| `/admin/market-scenarios` | 12 | 12 | 1 | 0 |

### Analyste

Connexion puis tableau de bord : **24**.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | **22** | 22 | 0 | 0 |
| `/markets` | 13 | 25 | 15 | 487 |
| `/strategies` | 13 | 13 | 2 | 0 |
| `/ai-agent` | 14 | 14 | 2 | 0 |
| `/my-analyses` | **23** | 23 | 11 | 0 |
| `/structuring` | 12 | 12 | 1 | 0 |
| `/academy` | 14 | 14 | 3 | 0 |
| `/stress-testing` | **20** | 20 | 8 | 0 |
| `/stress-testing/published` | 13 | 13 | 1 | 0 |
| `/stress-testing/scenarios-and-thresholds` | 13 | 13 | 2 | 0 |
| `/actuarial` | 14 | 14 | 4 | 0 |

### Administrateur

Connexion puis tableau de bord : **31**.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | **30** | 30 | 0 | 0 |
| `/markets` | 13 | 25 | 15 | 495 |
| `/trade` | 14 | 14 | 1 | 0 |
| `/portfolios` | 14 | 14 | 3 | 0 |
| `/transactions` | 13 | 13 | 1 | 0 |
| `/strategies` | 14 | 14 | 3 | 0 |
| `/ai-agent` | 14 | 14 | 2 | 0 |
| `/my-analyses` | **24** | 24 | 12 | 0 |
| `/structuring` | 12 | 12 | 1 | 0 |
| `/academy` | 14 | 14 | 3 | 0 |
| `/game-room` | 12 | 12 | 1 | 0 |
| `/arena` | 13 | 13 | 2 | 0 |
| `/academy/learners` | 12 | 12 | 2 | 0 |
| `/stress-testing` | **20** | 20 | 8 | 0 |
| `/stress-testing/published` | 13 | 13 | 1 | 0 |
| `/stress-testing/scenarios-and-thresholds` | 13 | 13 | 2 | 0 |
| `/actuarial` | 14 | 14 | 3 | 0 |
| `/admin/users` | 13 | 13 | 2 | 0 |
| `/admin/market-data` | 14 | 14 | 3 | 0 |
| `/admin/learning-content` | 13 | 13 | 3 | 0 |
| `/admin/ai-data` | 12 | 12 | 1 | 0 |
| `/admin/ai-models` | **17** | 17 | 6 | 0 |
| `/admin/market-scenarios` | 12 | 12 | 1 | 0 |
| `/admin/simulation-settings` | 12 | 12 | 1 | 0 |
| `/admin/players` | 12 | 12 | 1 | 0 |
| `/admin/announcements` | 12 | 12 | 1 | 0 |
| `/admin/results` | **17** | 17 | 5 | 0 |
| `/admin/statistics` | 13 | 13 | 2 | 0 |
| `/admin/supervision` | **16** | 16 | 5 | 0 |
| `/admin/audit-log` | 14 | 14 | 4 | 0 |

### Ce que dit la mesure

- **Le cadre de l'application coûte 11 requêtes à chaque chargement complet.** Il lit le compte, les préférences, la photo, la liste de suivi, les alertes, la cloche, le catalogue entier, le catalogue d'origine, le mode des données, les places et les cotations du bandeau. Il ne reste que 4 requêtes pour l'écran lui-même.
- **Par le menu, tout va bien** (1 à 15) : le cache de l'application sert déjà le cadre. Le problème vient des chargements complets : lien ouvert, page rechargée, parcours automatiques.
- **Les tableaux de bord** lisent aussi ce qui est sous la ligne de flottaison. Chez l'administrateur, c'est le portefeuille d'exemple entier : 12 requêtes invisibles au premier écran.
- **« Mes analyses »** lit neuf listes sur deux services, toutes nécessaires à son onglet « Toutes ».
- **Un vrai doublon** : chez l'administrateur, `/admin/results` demandait les auteurs trois fois (`POST /admin/result-owners`), une fois par liste arrivée.
- **Les 429 de `/markets`** (colonne de droite) sont des **logos**, sans jeton. Le défilement jusqu'en bas de la mesure affiche les 1 150 instruments du catalogue, et leurs images dépassent le quota de l'adresse IP. Un utilisateur ne fait pas défiler 1 000 lignes en quelques secondes ; c'est noté hors du périmètre (ADR-094, Conséquences).

## Après

*Mesuré sur la plateforme réelle après la mise en ligne (nuit du 18 au 19/11), même script, mêmes comptes.*
