# ADR-115 — Chiffres sans zéro barré, champs visibles, ouverture sur l'application

- **Statut :** accepté (24/12/2026)
- **Exigence :** EXT-246, revue de la typographie, de la mise en page et des icônes demandée le 24/12/2026. L'utilisateur a validé toutes les propositions, sauf celle sur les logos des sociétés, qui restent tels quels.

## D1 — Les chiffres en Hanken Grotesk

Le zéro d'Atkinson Hyperlegible est toujours barré ; aucune option de la police ne l'enlève. Dans un montant (« 100 000,00 »), les barres gênent la lecture. Les dix chiffres viennent donc de Hanken Grotesk (OFL, 5 Ko), par une face de même nom limitée à U+0030-0039 (`styles/fonts.css`). Les lettres restent en Atkinson. La police mono n'est plus utilisée par l'interface ; `tabular-nums` garde l'alignement.

## D2 — L'accueil s'ouvre sur l'application

« Voyez le risque avant d'acheter. » remplace le mot FLOORLIGHT, déjà dans la barre du haut. À côté, une capture du vrai ticket d'ordre, le feu de risque à l'orange, sur une valeur de Tunis simulée : aucun cours de fournisseur n'est montré à un visiteur. Plus de police manuscrite ni d'étage épinglé à l'ouverture. Remplace l'ADR-063 D1 et D3 pour l'ouverture, et l'ADR-114 D3 pour Bodoni Moda.

## D3 — Un champ se voit

- Fond blanc et bordure `--field-border`, 3:1 au moins sur le fond (WCAG 1.4.11) ; un champ ne ressemble plus à un bouton désactivé.
- Une liste porte un chevron. Un choix sélectionné est vert, la couleur de l'action.
- Le texte de l'application gagne 1 px : 13, 15 et 16 px.

## D4 — Moins de vide, moins de répétitions

- Trader sans instrument : les ordres passent à côté du ticket. Portefeuilles : la répartition sous les positions. Stratégies : les stratégies en direct à droite tant qu'aucun résultat n'est affiché.
- La bande des cotations n'est que sur le tableau de bord et les marchés.
- Un bouton ou un nombre déjà donné par le menu, la barre du haut ou le bandeau de la page n'est pas répété.
- Marchés pour un visiteur : pas de colonne de cours quand tous sont réservés.

## D5 — Icônes

Lucide reste le seul jeu. Une seule icône de tri (`ChevronsUpDown`) ; la fiole ne dit plus que « Simulé » ; l'étincelle est réservée à Dali. Pas de ⓘ sur chaque ligne d'une liste quand l'écran ouvert dit la même chose.

## Fichiers qui ne servent plus

Les polices Bodoni Moda, Caveat Brush et Atkinson Mono, et la photo `papiers-de-cotation`, restent dans le dépôt : à supprimer avec l'accord de l'utilisateur.
