# ADR-069 — L'accueil : effets au défilement plus fluides

- **Statut :** accepté le 13/11/2026, décisions prises en autonomie (demande du 13/11/2026, [`docs/demandes/2026-11-13-accueil-connexion.md`](../demandes/2026-11-13-accueil-connexion.md), partie 1, point 6).
- **Exigences :** **EXT-93** ; EXT-86 (Lighthouse de l'accueil), UI-01.
- **Liens :** la chorégraphie de l'accueil ([ADR-063](ADR-063-accueil-scroll-choregraphie.md) D2 : un seul gestionnaire de défilement, un seul IntersectionObserver) ; rien ne bouge au chargement ([ADR-013](ADR-013-identite-visuelle-mouvement-planete.md) D9) ; nature des valeurs ([ADR-034](ADR-034-valeurs-de-marche.md)).

## Contexte

Tout l'existant reste : mot-logo, trois étages épinglés (ouverture, port de nuit, quatre marchés), mots qui montent, lignes qui s'allument, apparitions atome par atome, barre de lecture dorée en haut de l'écran. La demande en veut davantage, plus élégants, sans perdre la fluidité ni la note Lighthouse sur téléphone (≥ 90).

## D1 — Aucun écouteur de plus

Chaque nouvel effet est piloté par l'une des deux sources existantes :

| Source | Ce qu'elle écrit | Nouveaux effets |
|---|---|---|
| Le gestionnaire de défilement (`useScrollChoreography`, une mesure et une écriture par image, `requestAnimationFrame`) | `--v` sur chaque `[data-view]` : son passage dans l'écran, de 0 (il entre en bas) à 1 (il sort en haut), calculé par `viewProgress` (fonction pure, testée) | ruban du résumé ; parallaxe des photos |
| L'observateur d'apparition (`useRevealObserver`) | `data-in` sur chaque élément marqué, une fois | filets de tête de bande ; chiffres qui comptent |

Les éléments `[data-view]` sont cherchés à chaque image : ils arrivent avec leurs données, ou sont hors de la page (pied de page). En quittant l'accueil, `--v` est retiré : ailleurs, rien ne bouge.

## D2 — Les quatre effets ajoutés

1. **Révélation section par section.** En tête de chaque bande (la phrase, Économie, Ce que vous trouvez ici, Questions), un filet se trace de gauche à droite (1,6 s) quand la bande arrive ; ses mots montent ensuite, comme avant. Les filets appartiennent au registre Didone (docs/02).
2. **Chiffres qui comptent.** Les nombres de « Quatre marchés » et de « Ce que vous trouvez ici » comptent de 0 à leur valeur (1,1 s, ralentissement cubique) quand leur ligne apparaît. Un chiffre déjà à l'écran quand sa valeur arrive ne compte pas : rien ne bouge sous les yeux. Pendant le compte, la valeur exacte, invisible, garde la largeur et le texte part du bord gauche, qui ne bouge pas : le parcours « aucun décalage » mesurait d'abord 0,0001 de décalage, corrigé à 0. Le nom accessible du chiffre (bouton de sa fiche) porte toujours la valeur exacte.
3. **Ruban du résumé.** En tête du « Résumé des marchés », les chiffres du jour à la file (nom, valeur, variation, nature en toutes lettres), comme le ruban d'une corbeille. Il glisse vers la gauche d'un quart de sa longueur pendant son passage dans l'écran, au rythme du défilement : **jamais de défilement automatique**. Il est décoratif pour un lecteur d'écran (`aria-hidden`, rien de focalisable) : les mêmes chiffres sont lus juste en dessous. Un cours réservé aux inscrits n'y figure pas. Sa hauteur est réservée pendant la lecture.
4. **Parallaxe légère.** La photo de 1963 monte un peu moins vite que son cadre dans l'étage des marchés (−3 % au plus) ; celle du bandeau « En pleine lumière » glisse de ±8 % de sa hauteur. Un zoom couvre toujours le cadre.

**Barre de lecture :** elle existait déjà (`.d-rail`, écrite par le même gestionnaire) ; gardée telle quelle.

## D3 — Moins d'animations

Avec `prefers-reduced-motion: reduce`, ni le gestionnaire ni l'observateur ne sont installés : les filets sont tracés, les chiffres affichés, le ruban et les photos immobiles (règles CSS de repli en plus).

## Vérification

- Tests unitaires : `viewProgress` et `countEasing` (exemples calculés à la main), `CountUp` (sous l'écran : de 0 à la valeur exacte ; à l'écran ou sans chorégraphie : valeur exacte d'emblée), le gestionnaire écrit `--v` sur le ruban et le pied de page et le retire en quittant l'accueil, le ruban sans élément focalisable.
- Parcours `e2e/home.spec.ts` : aucune tâche longue ni décalage pendant tout le défilement, à toutes les largeurs.
- Captures à 1 440, 768 et 390 px (animations actives) ; console sans erreur ni avertissement.

## Conséquences

- Quatre effets de plus pour le prix d'une recherche de quelques éléments par image.
- Le ruban répète des chiffres déjà présents : c'est voulu (décor lisible), et il en dit la nature.
