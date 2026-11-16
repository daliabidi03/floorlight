# ADR-079 — Fondations visuelles de l'application : image de page, défilement, typographie, états

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026 au soir, [`docs/demandes/2026-11-14-design-academie-dali.md`](../demandes/2026-11-14-design-academie-dali.md), lot 1).
- **Exigences :** EXT-107, EXT-108, EXT-109.
- **Prolonge :** [ADR-064](ADR-064-identite-unique-et-peu-de-texte.md) (une identité, un thème par espace), [ADR-065](ADR-065-tableau-de-bord-et-cadre-de-l-application.md) ; `docs/02` §3, §6, §8 bis. Les skills `frontend-design`, `ui-ux-pro-max` et `taste-skill` ont été consultés ; `docs/02` prime sur eux (CLAUDE.md, règle 18).

## D1 — Garder l'identité, la rendre plus lisible

Les polices restent : Bodoni Moda pour les titres, Atkinson Hyperlegible Next pour le texte, Atkinson Hyperlegible Mono à chiffres tabulaires pour les nombres. L'échelle reste celle de 12 à 44 px. Trois règles de composition s'y ajoutent :
- **titres équilibrés** (`text-wrap: balance`) : jamais un mot seul sur la dernière ligne d'un titre ;
- **pas d'orphelin** en fin de paragraphe, d'élément de liste ou de définition (`text-wrap: pretty`) ;
- **75 signes au plus par ligne** pour un paragraphe de l'application. Des descriptions couraient sur 840 px, plus de 110 signes.

Écarté : une nouvelle police ou une nouvelle échelle. L'identité date d'ADR-054 et d'ADR-064, et la demande porte sur la lisibilité, pas sur un changement de style.

## D2 — Une image réelle par page, en bandeau (EXT-108)

Chaque adresse de l'application avait déjà son image d'archive (`PAGE_IMAGES`, domaine public ou CC0, créditée dans Sources), mais en vignette de 48 px seulement.
- **Montrée en bandeau** à droite de l'en-tête, à 320 px de large, dans l'application, quand **l'en-tête mesure au moins 880 px**. La mesure se fait avant le premier affichage.
  - Une règle sur la largeur de l'écran ne suffisait pas : à 1 280 px, dans la colonne de Trader, à côté du panneau d'ordre, le titre tombait sur deux lignes à côté de l'image.
  - À 1 024 px, la colonne du titre tombait à 340 px et ses actions s'empilaient.
- **Hauteur réglée sur celle du titre**, entre 128 et 240 px, l'image étant recadrée : elle ne repousse pas les chiffres de la page.
- Dans un en-tête plus étroit, la vignette reste et **le téléphone ne télécharge pas l'image large** : elle n'est même pas rendue.
- Poids : 137 Ko au plus en WebP, sous le budget de 150 Ko.
- **Les états vides** prennent par défaut l'image de la page ouverte au lieu d'un registre partout.
- **Pas de vidéo pour l'instant :** aucune courte séquence libre de droits et pertinente n'a été trouvée sans risque de licence. Les vidéos se feront page par page dans les lots suivants, quand un clip honnête existe.

## D3 — Le défilement : un seul gestionnaire, rien ne bouge à l'ouverture (EXT-109)

- **Un seul gestionnaire de défilement : Motion** (`useScroll`), qui partage un écouteur par conteneur et calcule dans sa propre boucle d'images, hors de React. Les apparitions passent par des observateurs d'intersection, qui n'écoutent pas le défilement.
- **Barre de progression :** un filet d'or en haut de l'écran, seulement sur une page de plus de deux écrans.
- **Apparition section par section :** une carte qui commence **sous** le premier écran monte de 16 px en apparaissant quand elle entre en vue. Ce qui est à l'écran à l'ouverture ne bouge jamais : la décision est prise avant le premier affichage.
- **Chiffres qui comptent :** les indicateurs du tableau de bord comptent jusqu'à leur valeur à l'entrée en vue, seulement s'ils commencent sous le premier écran. Les lecteurs d'écran ne lisent que la valeur finale.
- **Parallaxe légère :** l'image du bandeau descend de 24 px pendant les 320 premiers pixels de défilement. Elle part de 0 : rien ne bouge à l'ouverture.
- **Navigation de section collée** (`SectionNav`) : en haut pendant le défilement, section en cours marquée (`aria-current`). La section en cours est la dernière dont le début a passé 30 % de la hauteur de l'écran, d'après le défilement de Motion. Un observateur d'intersection perdait la section en cours au milieu d'un long quiz, dont l'ancre n'est que le titre. Sur un téléphone, l'étape en cours reste visible dans la liste. Appliquée au profil et au plan des leçons (numéroté).
- **`prefers-reduced-motion`** et l'impression : tout reste visible et immobile.

Mesuré sur la plateforme réelle : décalage de mise en page à l'ouverture entre 0,001 et 0,005, contre 0,1 pour le seuil de Google.

## Conséquences

- Nouveaux composants : `PageBanner`, `SectionNav`, `ReadingProgress`, `CountOnView`, `useRevealBelowFold`.
- Tests : `PageBanner.test.tsx`, `use-reveal-below-fold.test.tsx`, `EmptyState.test.tsx`. Les budgets de mots, de chevauchement et de texte coupé restent bloquants et verts (369 parcours de l'interface).
- Une règle globale réduisait toute image de l'en-tête à 32 px ; elle exclut désormais le bandeau.
