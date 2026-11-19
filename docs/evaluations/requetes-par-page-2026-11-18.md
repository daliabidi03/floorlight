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

Requêtes **avec jeton**, le 19/11 de 4 h 20 à 4 h 40, sur `feature/NFR-01-requetes-par-page` e43f4fc2 en ligne. En gras : au-delà de 15. Mesures brutes : [`requetes-par-page/apres.jsonl`](requetes-par-page/apres.jsonl), sans la liste des requêtes sans jeton.

### Apprenant

Connexion puis tableau de bord : 15 au premier écran, 23 page entière.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | 13 | 21 | 0 | 0 |
| `/markets` | 7 | 19 | 2 | 426 |
| `/trade` | 7 | 7 | 0 | 0 |
| `/portfolios` | 9 | 9 | 5 | 0 |
| `/transactions` | 6 | 6 | 1 | 0 |
| `/strategies` | 7 | 7 | 3 | 0 |
| `/ai-agent` | 7 | 7 | 2 | 0 |
| `/my-analyses` | 7 | 7 | 3 | 0 |
| `/structuring` | 5 | 5 | 1 | 0 |
| `/academy` | 7 | 7 | 3 | 0 |
| `/game-room` | 5 | 5 | 1 | 0 |
| `/arena` | 6 | 6 | 2 | 0 |
| `/stress-testing/published` | 6 | 6 | 3 | 0 |

### Formateur

Connexion puis tableau de bord : 9 au premier écran, 18 page entière.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | 7 | 14 | 0 | 0 |
| `/markets` | 6 | 18 | 2 | 411 |
| `/structuring` | 5 | 5 | 0 | 0 |
| `/academy` | 7 | 7 | 3 | 0 |
| `/arena` | 6 | 6 | 2 | 0 |
| `/academy/learners` | 5 | 5 | 1 | 0 |
| `/stress-testing/published` | 6 | 6 | 2 | 0 |
| `/admin/learning-content` | 6 | 6 | 2 | 0 |
| `/admin/market-scenarios` | 5 | 5 | 1 | 0 |

### Analyste

Connexion puis tableau de bord : 10 au premier écran, 19 page entière.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | 8 | 15 | 0 | 0 |
| `/markets` | 6 | 18 | 2 | 419 |
| `/strategies` | 6 | 6 | 0 | 0 |
| `/ai-agent` | 7 | 7 | 2 | 0 |
| `/my-analyses` | 9 | 9 | 5 | 0 |
| `/structuring` | 5 | 5 | 1 | 0 |
| `/academy` | 7 | 7 | 3 | 0 |
| `/stress-testing` | 13 | 13 | 8 | 0 |
| `/stress-testing/published` | 6 | 6 | 1 | 0 |
| `/stress-testing/scenarios-and-thresholds` | 6 | 6 | 2 | 0 |
| `/actuarial` | 7 | 7 | 3 | 0 |

### Administrateur

Connexion puis tableau de bord : 13 au premier écran, 24 page entière.

| Écran | Premier chargement, premier écran | Page entière | Par le menu | 429 |
|---|---|---|---|---|
| `/dashboard` | 11 | 22 | 0 | 0 |
| `/markets` | 7 | 19 | 2 | 437 |
| `/trade` | 7 | 7 | 0 | 0 |
| `/portfolios` | 7 | 7 | 2 | 0 |
| `/transactions` | 6 | 6 | 1 | 0 |
| `/strategies` | 7 | 7 | 3 | 0 |
| `/ai-agent` | 7 | 7 | 2 | 0 |
| `/my-analyses` | 10 | 10 | 6 | 0 |
| `/structuring` | 5 | 5 | 1 | 0 |
| `/academy` | 7 | 7 | 3 | 0 |
| `/game-room` | 5 | 5 | 1 | 0 |
| `/arena` | 6 | 6 | 2 | 0 |
| `/academy/learners` | 5 | 5 | 2 | 0 |
| `/stress-testing` | 13 | 13 | 8 | 0 |
| `/stress-testing/published` | 6 | 6 | 1 | 0 |
| `/stress-testing/scenarios-and-thresholds` | 6 | 6 | 2 | 0 |
| `/actuarial` | 7 | 7 | 3 | 0 |
| `/admin/users` | 6 | 6 | 2 | 0 |
| `/admin/market-data` | 7 | 7 | 3 | 0 |
| `/admin/learning-content` | 6 | 6 | 3 | 0 |
| `/admin/ai-data` | 5 | 5 | 1 | 0 |
| `/admin/ai-models` | 10 | 10 | 6 | 0 |
| `/admin/market-scenarios` | 5 | 5 | 1 | 0 |
| `/admin/simulation-settings` | 5 | 5 | 1 | 0 |
| `/admin/players` | 5 | 5 | 1 | 0 |
| `/admin/announcements` | 5 | 5 | 1 | 0 |
| `/admin/results` | 8 | 8 | 4 | 0 |
| `/admin/statistics` | 6 | 6 | 2 | 0 |
| `/admin/supervision` | 9 | 9 | 5 | 0 |
| `/admin/audit-log` | 7 | 7 | 4 | 0 |

### Ce que dit la mesure

- **Au premier écran, chaque page tient en 15 requêtes au plus**, pour les quatre rôles : de 5 à 13 après un chargement complet (avant : jusqu'à 29), 15 au plus juste après la connexion (avant : 30). Le cadre de l'application ne coûte plus que 4 requêtes : le reste de l'ouverture arrive groupé (`/me/startup`), et le catalogue comme le glossaire sont gardés le temps de la visite.
- **Page entière, les tableaux de bord de l'apprenant et de l'administrateur dépassent encore 15** (21 à 24) : ce qui est sous la ligne de flottaison se lit quand on descend, plus au chargement. Ces lectures s'étalent donc avec le défilement, au lieu de partir ensemble à l'ouverture.
- **Cinq écrans en trois secondes, pour chaque rôle, sans un seul 429 avec jeton** : `e2e/request-budget.spec.ts`, vert sur la plateforme réelle (série du 19/11 à 4 h 16 : 304 réussis, aucun échec, aucun nouvel essai).
- **Les 429 de `/markets` restent** : ce sont les logos, sans jeton, quand la mesure fait défiler les 1 150 instruments (hors périmètre, ADR-094).
- **Trois corrections de la nuit**, chacune trouvée par un parcours réel et reproduite par un test : un lien `?onglet=widgets` n'affichait plus les widgets différés de l'administrateur ; les widgets de l'analyste partaient 600 px avant d'arriver à l'écran (16 requêtes au lieu de 15) ; l'échelle de prix d'un graphique changeait de largeur au chargement (décalage sur la fiche publique d'une obligation, défaut déjà présent sur `main`).

