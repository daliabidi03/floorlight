# ADR-087 — Matrice des rôles et tableaux de bord par rôle

- **Statut :** accepté le 16/11/2026, pris en autonomie dans le cadre de la mission EXT-121 à EXT-130 ([`docs/demandes/2026-11-16-roles-et-tableaux-de-bord.md`](../demandes/2026-11-16-roles-et-tableaux-de-bord.md)).
- **Exigences :** EXT-125 (apprenant, en-tête, parcours, « Mes droits »), EXT-126 (formateur), EXT-127 (analyste, administrateur, aperçu par rôle).
- **Prolonge :** ADR-086 (source unique des accès), ADR-065 (tableau de bord professionnel), ADR-036 (verre intelligent), EXT-13 (visite guidée).

La matrice finale (permissions, menus, tableaux de bord, preuves) est dans [`docs/securite/matrice-roles.md`](../securite/matrice-roles.md), section « Après » ; ADR-086 en donne les décisions d'accès.

## Contexte

Jusqu'ici, `/dashboard` montrait :

- la vue du portefeuille à qui en gère un ;
- le pilotage de la plateforme à l'administrateur ;
- un résumé de la séance aux autres.

Le formateur et l'analyste n'y trouvaient rien de leur métier.

## Décisions

### D1 — Un tableau de bord par rôle, choisi par le rôle le plus large

`dashboardRoleOf(roles)` choisit, dans l'ordre, ADMIN, INSTRUCTOR, ANALYST, puis TRADER.

Ce qui est commun à tous les rôles :

- l'en-tête : « Bonjour, prénom » (le premier mot du pseudonyme, sans la note entre parenthèses) ;
- un badge du rôle ;
- l'objectif en une phrase ;
- trois actions rapides au plus, en boutons secondaires, filtrées par `canOpen`. Le bouton principal de l'écran reste celui de la barre du haut.

L'objectif, les actions et les blocs de chaque rôle sont décrits une seule fois, dans `features/dashboard/utils/role-dashboards.ts`. La page et l'aperçu par rôle lisent tous deux ce fichier.

### D2 — Ce que chaque rôle voit

| Rôle | Contenu | Lectures |
|---|---|---|
| Apprenant | « Où en suis-je ? » : Académie (leçons validées, prochaine leçon), Salle des jeux (points, niveaux réussis), Arène (rang dans le concours en cours), puis la vue du portefeuille existante | progression, parcours, salle des jeux, concours et classement : routes existantes |
| Formateur | apprenants actifs, en difficulté, concours ; progression moyenne par parcours ; qui aider ; concours ouverts ; dernières leçons publiées | **nouvelle** `GET /learners/overview` (F-EXT-18), concours, contenus |
| Analyste | dernier stress test (feu), banques fragiles, banques sous le seuil de solvabilité de la BCT, dernier calcul actuariel | stress tests, guide (seuils en vigueur), études actuarielles : routes existantes, filtrées par titulaire |
| Administrateur | pilotage existant ; comptes par rôle et nouveaux inscrits ; dernières entrées d'audit ; modèles de Dali et leur quota ; liens vers l'aperçu des autres rôles | **nouvelles** `GET /admin/users/summary`, `GET /admin/statistics/dali` (modèles), audit existant |

### D3 — Le « feu de risque » de l'analyste

La demande cite F-RSK-11, le feu d'**un ordre** dans **un portefeuille**. L'analyste n'a ni ordre ni portefeuille (ADR-086, moindre privilège).

Son feu est donc la pire zone atteinte par une banque dans son dernier stress test, avec les seuils en vigueur (ST-MDL-04, règles de la BCT).

Il s'écrit en mot et en icône (« Feu rouge »), jamais par la couleur seule.

### D4 — Seuils du formateur

| Seuil | Valeur |
|---|---|
| Apprenant actif | 7 jours |
| En difficulté | 2 quiz tentés sans réussite |
| Apprenants en difficulté montrés | les 5 premiers |

Les seuils sont renvoyés par l'API (`activeWindowDays`, `strugglingFailedQuizzes`) et affichés tels quels. La formule est F-EXT-18, avec son exemple calculé à la main.

Le calcul lit la progression de chaque apprenant : une lecture par apprenant. La classe d'une école reste petite ; au-delà de quelques centaines de comptes, il faudra une requête agrégée.

### D5 — L'aperçu par rôle de l'administrateur

**Il est fait sans affaiblir la sécurité :**

- `POST /api/v1/admin/role-previews/{role}` (`user:read`) renvoie la définition du rôle et inscrit `ROLE_PREVIEW_OPENED` au journal d'audit chaîné, avec le rôle pour cible.
- Il ne prend l'identité d'aucun compte et n'émet aucun jeton.
- La page montre :
  - le menu exact du rôle, calculé par `visibleNavigation` sur ses permissions ;
  - les blocs et les actions rapides de son tableau de bord, en texte, jamais en liens ;
  - ses droits en français.
- Chaque onglet ouvert relit le serveur, sans cache : chaque regard est tracé.

**Écart avec la demande :** l'aperçu ne montre pas de chiffres de démonstration.

- Il faudrait un second jeu de données synthétiques pour chaque lecture des quatre tableaux de bord, servi par le serveur.
- Ce serait une seconde source de chiffres à tenir à jour, pour un écran d'administration.
- Les captures réelles de chaque tableau de bord, prises sur les comptes de démonstration, sont dans `docs/rapport/captures/roles/` et sur l'accueil (EXT-128).

### D6 — « Mes droits » et la visite de chaque rôle

- **« Mes droits »** dans le Profil :
  - lit `GET /api/v1/me/permissions` (chaque permission et sa description du catalogue, en français) ;
  - nomme le rôle ;
  - propose « Relancer la visite ».
- **La visite guidée (EXT-13) suit le parcours du rôle**, en 4 à 5 étapes :

  | Rôle | Étapes |
  |---|---|
  | Apprenant | tableau de bord, marchés, Trader, portefeuilles, Académie |
  | Formateur | tableau de bord, Académie, suivi des apprenants, contenus, Arène |
  | Analyste | tableau de bord, marchés, stress testing, actuariat, Mes analyses |
  | Administrateur | tableau de bord, comptes, supervision, journal d'audit |

  Le mode démonstration de la soutenance garde la visite complète.
- **L'invitation est retenue par compte** dans ce navigateur, et non plus une fois pour tout le navigateur : un formateur qui se connecte après un apprenant est invité à son tour.

### D7 — Rien ne disparaît

- Le résumé de la séance reste pour le formateur et l'analyste, après leur contenu.
- Les widgets personnalisables restent pour tous.
- La vue du portefeuille de l'apprenant est inchangée.

## Conséquences

- Les nouvelles routes sont protégées côté serveur :
  - `learner_progress:read` pour `/learners/overview` ;
  - `user:read` pour le résumé des comptes et l'aperçu par rôle ;
  - `statistics:read` pour Dali ;
  - un jeton valide pour `/me/permissions`.
- Des tests d'intégration le prouvent : 200 pour le bon rôle, 403 pour les autres, 401 sans jeton.
- Ajouter un bloc au tableau de bord d'un rôle, c'est l'ajouter à sa vue et à `ROLE_BLOCKS`.
