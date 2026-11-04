# Les trois directions artistiques (04/11/2026)

Maquettes réelles et fonctionnelles du haut de l'accueil et de l'en-tête du tableau de bord, branchées sur la plateforme : aucune donnée n'est écrite dans le code. Chaque direction a sa branche, partie de `feature/UI-01-base-direction-artistique` (la planète en vraie 3D).

Dans chaque dossier : `accueil-` et `tableau-de-bord-`, `sombre-` et `clair-`, `1440` et `390` (WebP), et `apercu.gif`, 10 secondes (5 s d'accueil, 5 s de tableau de bord). Prises avec `apps/web/e2e/direction-captures.spec.ts`, sur la vraie carte graphique.

| | A · Salle de nuit | B · Verre et lumière | C · Éditorial financier |
|---|---|---|---|
| **Branche** | `feature/UI-01-da-salle-de-nuit` | `feature/UI-01-da-verre-et-lumiere` | `feature/UI-01-da-editorial-financier` |
| **Dossier** | [`salle-de-nuit/`](salle-de-nuit/) | [`verre-et-lumiere/`](verre-et-lumiere/) | [`editorial-financier/`](editorial-financier/) |
| **L'idée** | La salle la nuit : la planète s'allume à l'ouverture des places, un tableau d'affichage bat au rythme du marché | Le marché est de la lumière : elle traverse la planète et ressort décomposée en classes d'actifs | Une une de journal : le gros titre est l'information du moment |
| **Titre de l'accueil** | « La salle de marché, en direct. » | « Voyez clair dans les marchés. » | « 19 places sur 30 sont ouvertes. » (en direct) |
| **Palette** | Sombre : nuit #05080f, ambre #ffb84d, aurore verte, bleue et rose. Clair : aube #f2f6fd, ambre #e08a12 | Sombre : encre violette #08070f, lilas #b4a4ff. Clair : cristal #f6f6fc, violet #5b3df5. Quatre rayons, un par classe d'actifs | Cobalt #1b3df0, jaune #ffd60a, encre #0b0b10, papier #fbfbf6, en aplats, identiques dans les deux thèmes |
| **Typographie** | Big Shoulders Display, condensée et capitale, comme un tableau de gare | Sora, très fine et en bas de casse | Archivo très grasse et élargie pour les titres, Newsreader (sérif) pour le texte |
| **Texture** | Grille de terminal, aurore mouvante, plaquettes à volets | Vitres empilées, reflets, anneau de spectre autour de la sphère | Aucune : des aplats et des filets de 2 px, angles droits |
| **Graphiques** | Courbes lumineuses sur fond sombre, gain et perte très saturés | Bandes de spectre, une couleur par classe d'actifs ; le portefeuille devient un spectre | Grands chiffres et courbes à l'encre dans une grille bento |
| **Mouvement** | Volets qui tombent et se posent sur le chiffre, aurore lente, planète | Vitres qui suivent la souris, rayons qui respirent, sphère | Peu de mouvement : le titre change avec le marché, la planète tourne seule |
| **Couleur gain / perte** | Vert et rouge ; l'ambre reste neutre | Vert et rouge ; les rayons évitent ces deux teintes | Vert et rouge ; cobalt et jaune restent neutres |

## Ce qui reste à faire sur la direction choisie

Ce sont des maquettes : seuls le typage et ESLint ont été passés sur le code touché. Les tests qui lisent les anciens textes, les contrastes (`tokens.test.ts`), le préchargement des polices, Lighthouse et les traces de performance viennent avec l'application à tout le site.
