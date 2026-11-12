# ADR-064 — Une seule identité, un thème fixe par espace, peu de texte

- **Statut :** accepté le 12/11/2026, décisions prises en autonomie (demande du 12/11/2026, [`docs/demandes/2026-11-12-identite-tableau-de-bord-clarte.md`](../demandes/2026-11-12-identite-tableau-de-bord-clarte.md), lot 1 et règle n° 1).
- **Exigences :** **EXT-87**, **EXT-88** (ajoutées à `docs/01` le 12/11/2026, autorisation explicite) ; NFR-04 modifiée, EXT-46 sans objet ; UI-01, NFR-02.
- **Liens :** étend le registre de l'accueil ([ADR-063](ADR-063-accueil-scroll-choregraphie.md)) à toute la partie publique ; remplace la direction « verre et lumière » ([ADR-030](ADR-030-direction-verre-et-lumiere.md)) et le choix du thème ([ADR-050](ADR-050-serie-guide-et-corrections.md) D2) ; [ADR-054](ADR-054-typographie.md) (polices).

## Contexte

Le site avait deux identités : l'accueil en Didone (plâtre, encre, or, filets), le reste en « verre et lumière » violet, chacun en sombre et en clair au choix. L'utilisateur demande une seule famille, un thème fixe par espace et beaucoup moins de texte. Le sujet officiel (PDF, relu le 12/11/2026) n'exige aucun choix de thème : ce choix disparaît partout, profil compris.

## D1 — Deux espaces, chacun son thème

| Espace | Pages | Thème | Registre |
|---|---|---|---|
| `public` | accueil, Découvrir, Marchés et fiches pour un visiteur, Places, Apprendre, Sources, À propos, Design, connexion, inscription et liens reçus par e-mail, page introuvable | clair | Didone : Bodoni Moda pour tout, plâtre `#F7F7F4`, papiers, encre `#070707`, or `#806014` pour le texte d'accent, filets, aucun arrondi |
| `app` | toutes les pages après connexion (et les marchés pour une session ouverte) | sombre | presque noir `#0A0A0B`, cartes `#131315`, bordure d'un pixel, un seul accent or `#E3BD76`, titres en Bodoni Moda, texte en Atkinson Hyperlegible |

- **Avant le premier affichage :** `public/space-init.js` pose `data-space` et `data-theme` sur `<html>` d'après l'adresse (même liste que les routes, vérifiée par `space-init.test.ts`). Les marchés, ouverts à tous, sont dans l'application pour une session ouverte dans ce navigateur (indice de session de l'ADR-005).
- **Ensuite :** le cadre de chaque page confirme son espace (`useSpace`, avant le dessin). Les graphiques lisent le thème de l'espace (`useSpaceTheme`).
- Les deux espaces partagent le logo, l'or et la police des titres : une seule famille.

## D2 — Ce qui est retiré

- Le bouton soleil / lune : barre du haut, en-tête public, connexion, menu du compte, page Design.
- La synchronisation du thème avec le profil, son état mémorisé (version 3 des préférences : la devise, le fuseau et la barre latérale sont repris) et le parcours `e2e/theme.spec.ts`. Les parcours qui passaient chaque écran dans les deux thèmes le passent dans le thème de son espace.
- Le décor « verre et lumière » : fond de lumière, flou des cartes, lueur qui suit la souris (`useGlassGlow`). Les cartes gardent leur nom de classe (`surface-glass`), désormais pleines.
- Newsreader n'est plus chargée (titres en Bodoni Moda) ; ses fichiers et ses mentions sont retirés (accord de l'utilisateur du 12/11/2026).
- Dali et la cloche n'apparaissent plus sur les pages publiques.

## D3 — Le profil n'a plus de thème

`GET` et `PUT /api/v1/me/preferences` ne portent plus que la devise de référence et le fuseau ; un ancien client qui envoie encore `theme` est ignoré. La colonne `core.user_preferences.theme` et les choix déjà faits sont retirés par la migration V82, avec l'accord de l'utilisateur du 12/11/2026, après une sauvegarde de la base (`task db:backup`) faite avant la mise en ligne de core-api. L'export des données personnelles ne contient plus de thème.

## D4 — L'en-tête commun et le complément derrière ⓘ

- `PageHeader` est l'en-tête de chaque page, publique ou connectée : un titre de 2 à 4 mots, une seule ligne « à quoi sert cette page » (12 mots au plus, vérifié pour chaque route par `page-purposes.test.ts`), 3 actions au plus. L'étiquette « À quoi sert cette page : » n'est plus visible ; le lecteur d'écran l'annonce.
- **Le complément** (`description`) ne s'affiche plus sous le titre : il s'ouvre derrière un ⓘ à côté de lui (`PageDetails`). Cela vaut d'un coup pour toutes les pages qui en avaient un.
- **Le nom d'un objet** (une place, un instrument, une leçon) est une donnée, pas un titre de page : il est exempt des 2 à 4 mots et tient sur deux lignes au plus (`isEntityTitle`). L'en-tête d'une fiche reste là pendant le chargement et en cas d'erreur.
- Titres renommés pour tenir en 2 à 4 mots : « Se connecter », « Apprendre la finance », « Les marchés », « Apprendre sans risque » (Découvrir), « Visiter la salle », « Places boursières du monde », « Design system », « Confirmer la nouvelle adresse ».
- La raison d'une redirection vers la connexion reste visible, en une phrase au-dessus du formulaire.

## D5 — L'audit de la règle n° 1, bloquant

`e2e/text-audit.ts` lit la page affichée, texte par texte, et `e2e/text-density.spec.ts` l'applique à chaque route à 1 440, 768 et 390 px, dans les parcours de l'interface (donc dans `task check`) :

| Contrôle | Mesure |
|---|---|
| Chevauchement | boîtes de chaque ligne de texte, rognées par leurs conteneurs ; seul le cœur de la ligne compte (20 % de marge de police en haut et en bas), sinon deux lignes serrées dont les lettres ne se touchent pas passaient pour un chevauchement |
| Texte coupé | un texte rogné par un conteneur `overflow: hidden \| clip`, ou raccourci par des points de suspension ou un nombre de lignes limité ; exception déclarée dans la page : `data-truncatable` (texte entier en `title`), `data-audit-marquee` (bandeau qui défile) |
| Taille, interligne | aucun texte sous 12 px ; un texte courant (20 px au plus) qui passe à la ligne a un interligne de 1,4 au moins (les grands titres, serrés par dessin, en sont exempts) |
| Premier écran | 120 mots au plus dans `main` (la barre et le menu sont les mêmes partout), hors cellules de tableau et nombres |
| En-tête | `data-page-header`, titre, ligne d'objectif, actions (l'accueil a son ouverture à la place, EXT-86) |
| Application seulement | phrases de 15 mots au plus, libellés (boutons, onglets, en-têtes de colonne, étiquettes) de 3 mots au plus |

**Couverture progressive :** au lot 1, les 22 routes publiques. Les écrans de l'application rejoignent la liste au lot 2, au fur et à mesure de leur refonte ; à la fin du lot 2, toutes les routes y sont. Aucun contrôle n'est affaibli pour une route : une route n'entre dans la liste que conforme.

**Défauts trouvés par l'audit et corrigés :** « compte gratuit » qui chevauchait la colonne voisine du pied de page à 768 px ; une pastille de filtre coupée dans la barre des Marchés publics ; les trois bandeaux de l'accueil en 10,5 px (passés à 12 px) ; 239 mots au premier écran de Sources, 194 d'À propos ; un titre de 8 mots (Découvrir) ; aucun titre de niveau 1 pendant le chargement d'une fiche.

## D6 — Choix de forme

- Dans la partie publique, les chiffres en colonnes gardent la police mono (prix des Marchés publics) : Bodoni partout ailleurs.
- L'information et les liens publics sont à l'encre (aucun bleu) ; aucun arrondi, pastilles comprises.
- Connexion et inscription : la vidéo d'ambiance devient une petite fenêtre au filet d'un pixel, en noir et blanc, posée sur le papier, comme la capture de l'accueil ; le titre tient sur une ligne.
- La barre et le pied de page s'alignent sur le bord des étages sur l'accueil seulement ; les autres pages gardent la largeur de leur contenu.

## Conséquences

- Un seul registre public, un seul registre de l'application ; le lot 2 refait le cadre de l'application sur cette base.
- `docs/02` §2, §3 et §5 et `CLAUDE.md` §12 (« thème de l'espace vérifié ») sont mis à jour.
- Contraste : `tokens.test.ts` vérifie les deux palettes (4,5:1 pour le texte, 3:1 pour l'interface).
