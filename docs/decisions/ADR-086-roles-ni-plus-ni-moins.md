# ADR-086 — Chaque rôle, ni plus ni moins : une source unique et une permission « jouer »

- **Statut :** accepté le 16/11/2026, pris en autonomie dans le cadre de la mission EXT-121 à EXT-130 ([`docs/demandes/2026-11-16-roles-et-tableaux-de-bord.md`](../demandes/2026-11-16-roles-et-tableaux-de-bord.md)) : « quand un choix est ambigu, applique le principe du moindre privilège ».
- **Exigences :** EXT-121 (source unique, menu exact), EXT-122 (page « Accès non autorisé »), EXT-123 (serveur : permissions et lecture seule), EXT-124 (Dali selon le rôle).
- **Prolonge :** ADR-002 (permissions vérifiées par chaque service), ADR-026 (Arène), ADR-062 et ADR-074 (corpus de Dali et ses audiences).
- **Audit de départ :** [`docs/securite/matrice-roles.md`](../securite/matrice-roles.md) et son annexe [`matrice-roles-endpoints.md`](../securite/matrice-roles-endpoints.md).

## Contexte

L'audit du code (phase 1) a trouvé des fonctions en trop et des fonctions manquantes :

- le formateur voyait « Mes analyses » (vide pour lui), jouait à la Salle des jeux et concourait aux défis ;
- l'analyste jouait à la Salle des jeux et voyait l'Arène ;
- l'analyste ne pouvait pas lire les seuils des zones qui colorent ses verdicts : l'écran et ses deux lectures demandaient `stress_scenario:manage`, une permission d'écriture ;
- un écran du menu ne pouvait demander qu'une permission : l'Arène ne pouvait pas s'ouvrir au formateur (`competition:manage`) sans lui donner `arena:compete` ;
- la page de garde affichait le code technique de la permission (« stress_test:run ») ;
- la visite guidée recopiait la permission de chaque écran, une seconde liste à tenir à jour ;
- Dali citait des passages du guide ouverts à tous, dont le lien menait à un écran fermé au rôle (le formateur était envoyé vers le Trader).

## Décisions

### D1 — Une seule source : `navigation.ts`

Chaque écran déclare son accès une fois, dans `apps/web/src/app/navigation.ts` :

- soit une permission (`"order:place"`) ;
- soit une liste dont **une suffit** (`ARENA_ACCESS = ["arena:compete", "competition:manage"]`).

La même déclaration sert :

- à la barre latérale et à la barre du bas (`visibleNavigation`) ;
- au routeur (`RequirePermission`) ;
- aux liens entre écrans (`canOpen`, hook `useCanOpen`) : bouton « Salle des jeux » de l'Académie, essai d'une leçon dans le simulateur, lien d'un exercice, tuile du Profil, étapes de la visite guidée ;
- au corpus de Dali (`build_dali_corpus.py` lit les mêmes constantes).

Plus aucune liste n'est recopiée ailleurs. Un test Vitest (`navigation-roles.test.ts`) fixe le menu exact de chaque rôle.

### D2 — Une nouvelle permission : `game_room:play` (indispensable)

Jouer les niveaux de la Salle des jeux demandait `academy:learn`, la permission de l'Académie. On ne pouvait donc pas laisser le formateur et l'analyste apprendre sans les laisser jouer.

`game_room:play` est donnée au TRADER et à l'ADMIN (migration `V90`). Elle est demandée :

- par le moteur de marché pour jouer (`app/api/game_room.py`) ;
- par le classement de la Salle des jeux, avec `competition:manage` et `game_room:manage` : le formateur suit les résultats de ses apprenants sans jouer à leur place.

**Option écartée :** retirer `academy:learn` au formateur et à l'analyste. Ils perdraient l'Académie, que la matrice cible leur donne.

### D3 — Concourir reste à l'apprenant

`arena:compete` est retirée au formateur et à l'analyste (`V90`).

- **Le formateur** garde l'Arène par `competition:manage` : il crée et suit les concours, lit leurs classements et celui de la Salle des jeux. L'onglet « Défis et badges » ne lui est pas montré.
- **L'analyste** n'a plus d'Arène. La matrice cible ne la lui donne pas, et son métier (stress testing, actuariat) n'y gagne rien.

Côté serveur : guide de l'Arène `hasAnyAuthority('arena:compete', 'competition:manage')`, défis personnels `arena:compete` seulement.

### D4 — Scénarios et seuils : lus par l'analyste, écrits par l'administration

risk-lab ouvre les deux lectures (`GET …/stress-scenarios`, `GET …/stress-thresholds`) à `stress_test:run` **ou** `stress_scenario:manage` (nouvelle dépendance `require_any_permission` de `libs/auth`). Chaque écriture (POST, PUT) demande toujours `stress_scenario:manage`.

L'écran s'ouvre à l'analyste **en lecture seule** :

- un encadré « Lecture seule » ;
- aucun bouton Publier, Modifier, En partir, Archiver ou Régler.

### D5 — « Mes analyses » demande une permission d'analyse

L'écran s'ouvre à qui lance au moins une analyse : `strategy:run`, `ai:use`, `stress_test:run` ou `actuarial:use`. Le formateur n'en a aucune : l'entrée disparaît de son menu.

### D6 — « Accès non autorisé », en français simple

Une adresse tapée sans la permission mène à une page aux couleurs du site :

- titre « Accès non autorisé » ;
- une phrase : « Cet écran n'est pas ouvert à votre rôle » ;
- un bouton « Retour à mon tableau de bord ».

Aucun code technique de permission n'est affiché.

### D7 — Dali n'envoie jamais un rôle vers un écran fermé

1. Une audience peut nommer plusieurs permissions séparées par `|`. `Passage.isReadableWith` en accepte une.
2. Un passage ouvert à tous qui porte un lien prend l'audience de l'écran visé (`within_link_audience`). Le guide « Passer un ordre » n'est plus lu que par qui ouvre le Trader. Pour les autres, Dali répond avec une page qu'ils ouvrent (par exemple « Découvrir »), ou nomme l'écran sans lien (« réservé à un autre rôle », G3).
3. Preuve :
   - un test du corpus vérifie qu'aucun lien n'est plus large que son écran ;
   - un jeu d'évaluation `evaluation-roles.json` (12 questions, 4 comptes) exige 100 % : aucune source ni aucun lien vers un écran fermé, et le bon écran pour le rôle qui l'ouvre.
   - Avec l'ancien corpus, ce jeu tombait à 58,3 % (4 renvois interdits) ; avec le nouveau, 100 %. Les cinq autres jeux d'évaluation gardent exactement leurs taux.

### D8 — Un seul mot : « apprenants »

Le menu disait « Suivi des apprenants », la page « Suivi des élèves ». Le titre, la description et la carte de la page disent maintenant « apprenants ». Ce mot est aussi celui de la demande, et Dali retrouve désormais l'écran quand on le lui demande avec ce mot.

## Conséquences

- Le serveur reste la seule barrière (SEC-02). Le frontend masque seulement ce qui ne s'ouvrirait pas.
- Ajouter un écran, c'est déclarer son accès une fois dans `navigation.ts`. Le menu, le routeur, les liens, la visite guidée et Dali suivent sans autre changement, après régénération du corpus (`task dali:corpus`).
- Un compte formateur ou analyste existant perd la Salle des jeux et les défis à la migration. Rien n'est effacé : ses parties et ses défis restent en base.
