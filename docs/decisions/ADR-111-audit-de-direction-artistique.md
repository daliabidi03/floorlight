# ADR-111 — Appliquer l'audit de direction artistique du 23/12/2026

- **Statut :** accepté (23/12/2026), application en cours
- **Exigence :** EXT-244, demande du 23/12/2026 : appliquer toutes les remarques de l'audit de design (7,2/10) et de la revue du site.

## D1 — Une palette pour chaque thème, un rôle pour chaque couleur

Menthe pour l'action, laiton pour la signature éditoriale, bleu pour l'information. Les valeurs sont dans `styles/tokens.css` (clair) et `styles/terminal.css` (sombre). Elles remplacent celles d'EXT-236 et de l'ADR-064.

En sombre, les teintes de fond des pastilles partent de couleurs un peu plus denses que celles de l'audit : sur un aplat à 25 %, les couleurs exactes donnaient de 4,09 à 4,39 de contraste, sous le seuil de 4,5. Le texte, lui, garde les couleurs exactes de l'audit.

## D2 — Atkinson Hyperlegible partout où l'on travaille, Bodoni pour les grands titres publics

La revue du site proposait Inter, l'audit Atkinson Hyperlegible : l'audit l'emporte. Les chiffres financiers sont en Atkinson Hyperlegible Mono.

## D3 — Rayons, durées, mouvement

Rayons de 6 px pour les commandes et de 10 à 12 px pour les panneaux, y compris sur la partie publique, qui avait des angles droits. Durées : 140 ms (survol, pression), 180 ms (menus, dialogues), 220 ms (apparition éditoriale).

## D4 — Une seule barre d'outils de tableau, un seul état vide

`shared/ui/TableToolbar` : la recherche prend la place, les filtres la suivent, les outils secondaires (vues, colonnes, export) sont groupés. `shared/ui/EmptyState` : une petite icône, la cause, l'action suivante ; plus de photographie dans les espaces de travail.

## D5 — Un seul bouton Dali par écran

Celui de la barre du haut. Le bouton de l'en-tête de page (EXT-119, ADR-083) disparaît : il répétait le premier.

## D6 — L'administration montre d'abord ce qui se décide

- Tableau de bord : l'état des services avant les marchés. Pas de bande de cotations dans l'administration.
- Comptes, audit, registre, scénarios, résultats : l'objet, son état et son action d'abord ; les métadonnées dans le détail ou dans « Colonnes ».
- Scénarios : le choc est l'actif qui perd le plus en une phase, lu dans la définition. Une crise réelle n'en a pas : ses cours sont ceux de l'histoire.
- Résultats : ni classement ni écart. L'ADR-039 garde le contenu d'un résultat à son seul auteur ; l'écran montre la période, la date et l'auteur.
