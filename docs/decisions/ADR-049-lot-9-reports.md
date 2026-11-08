# ADR-049 — Lot 9 : vérification, fusion et reports du lot 8

- **Statut :** accepté le 08/11/2026 (lot 9, décisions prises en autonomie, à relire par l'utilisateur).
- **Exigences :** EXT-24 (places), EXT-36 (étiquettes expliquées), EXT-42 et EXT-43 (harmonisation, relecture à 768 px), EXT-44 (documentation).
- **Documents liés :** [ADR-032](ADR-032-ci-sobre-et-verification-locale.md) (vérification locale), [ADR-043](ADR-043-places-du-monde.md) D6, [ADR-046](ADR-046-strategies-et-agent.md) D5, [ADR-048](ADR-048-finitions.md), `docs/demandes/2026-11-08-verification-fusion-et-lot-9.md`.

## D0 — Une vérification pour cinq lots empilés

Les lots 4 à 8 sont des branches empilées : la pointe du lot 8 contient les cinq. La vérification complète (images, `task seed`, `task check`, `task test:e2e:stack`, export OpenAPI) est faite une fois, sur cette pointe. Les PR sont ensuite fusionnées dans l'ordre (4, 5, 6, 7, 8), chacune après lecture de son code de sortie. À la fin, l'arbre de `main` est comparé à celui de la pointe vérifiée : il doit être identique (`git diff` vide).

**Écarté :** cinq vérifications complètes, une par lot (cinq fois une heure et demie de machine pour le même code final). Les états intermédiaires de `main` ont été testés par les tests ciblés de chaque lot au moment de son écriture.

## D1 — Un seul composant d'onglets

`Tabs` est le seul composant d'onglets : barre soulignée, flèches au clavier (Radix), onglet ouvert ramené dans sa rangée, ombre au bord quand des onglets restent cachés. Seule la rangée défile, à l'horizontale, jamais la page : un premier essai avec `scrollIntoView` faisait descendre l'accueil de 1 349 px quand les marchés se chargeaient sous l'écran (trouvé par le parcours réel `home.spec.ts`, reproduit par `Tabs.test.tsx`). Il garde la barre collée de la fiche d'un instrument (`stickyTopClassName`, `aside`). `PillTabs` et `StickyTabs` sont retirés, leurs six écrans passent à `Tabs`.

`SegmentedControl` reste : il choisit une valeur dans un panneau (une période, un actif, une méthode), il ne change pas de panneau. Ce n'est pas un onglet.

## D2 — Un seul emplacement pour le retour et pour la nature des données

- Le lien de retour (`BackLink`) est toujours en haut à gauche, au-dessus du titre, discret, et dit où il ramène. `PageHeader` le prend en paramètre (`backLink`) ; les écrans à en-tête propre l'utilisent au même endroit.
- Le badge de nature (« Simulé », « Fictif », « Historique réel »…) suit toujours le titre de l'écran (`badges`), jamais dans les actions ni dans la description.

## D3 — « Fictif » et « Historique réel » s'expliquent aussi

La bulle ⓘ, réservée à « Simulé » par ADR-046 D5, s'étend à « Fictif » et « Historique réel » : ce sont les deux autres natures des niveaux et des crises. La définition de « Fictif » tient maintenant en une phrase (V69). Les autres étiquettes gardent leur définition au survol.

## D4 — « Acheter » visible sans défiler sur tablette et téléphone

Sous 1 024 px, le pied du ticket d'ordre (total estimé et bouton) reste collé en bas de l'écran tant que le ticket est à l'écran, au-dessus de la barre de navigation du téléphone. Au-delà, le ticket défile dans sa propre zone, comme avant.

## D5 — Aucune liste de banques vide sans explication

Si le panel de banques arrive vide, le formulaire du stress test le dit et propose de réessayer : le panel arrive avec la plateforme, aucun écran ne permet d'en créer.

## D6 — Le tableau de bord à 768 px : l'essentiel d'abord

L'invitation à la visite guidée passe après la valeur du portefeuille et « Ce qui compte maintenant » : sur tablette, la valeur arrivait vers 1 050 px. Pour un superviseur, le résumé de la plateforme reste en tête : c'est la question de son tableau de bord.

## D7 — Toutes les places qui ont une source officielle

Voir [ADR-043](ADR-043-places-du-monde.md) D6 : une bourse de valeurs par pays qui n'en avait aucune, d'après la liste ISO 10383 ; 164 places.

## Conséquences

- Migrations : market-engine 0049 (49 places), core-api V69 (définition de « Fictif »).
- Les parcours qui cliquaient un bouton de retour à droite de l'en-tête suivent le lien en haut à gauche.
