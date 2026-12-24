# ADR-114 — Un seul thème, clair, et des pages allégées

- **Statut :** accepté (24/12/2026)
- **Exigence :** EXT-245, demande du 24/12/2026 : un site que n'importe qui peut ouvrir, lire vite et comprendre ; rien en trop, rien de répété, des proportions justes, un design lumineux « en mode clair ». La direction claire a été montrée et validée par l'utilisateur le même jour.

## D1 — L'application connectée passe en clair

Elle garde ses tokens (`styles/terminal.css`), avec de nouvelles valeurs : fond blanc à peine vert, surfaces blanches, vert pour l'action. La partie publique prend la même palette (`styles/tokens.css`). Remplace le thème sombre fixe d'EXT-88 et les couleurs sombres de l'ADR-111 D1. Toujours aucun bouton de thème.

## D2 — Une carte vedette verte par écran, au plus

`hero-panel` porte ce qui compte le plus : la position du trader, la prochaine leçon, le concours en cours. Le reste est blanc et calme.

## D3 — Atkinson Hyperlegible pour tous les titres

Bodoni Moda ne reste que sur le mot FLOORLIGHT de l'accueil. Remplace l'ADR-111 D2 pour les titres publics.

## D4 — Une information une seule fois

- Un texte, un avertissement ou un chiffre répété sur un même écran est retiré.
- Le détail (méthode, données du modèle, exports, sources) est dans un volet fermé : il reste à un clic.
- Un terme expliqué porte un soulignement pointillé ; l'icône ⓘ ne double plus chaque libellé.
- Restent visibles : l'avertissement de NFR-10, celui des prédictions, l'étiquette « Simulé » et le délai de chaque cours.

## D5 — Des proportions tenues

Barre latérale de 216 px (64 px repliée). Aucun cadre vide : une phrase à la place. Aucun défilement dans un panneau de saisie. Lignes de liste de 48 px. Grande image de clôture sur l'accueil seulement.
