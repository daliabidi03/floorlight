# ADR-116 — L'accueil, du jour à la nuit

- **Statut :** accepté (24/12/2026). L'utilisateur a validé la page d'accueil comme version finale le 24/12/2026.
- **Exigence :** EXT-247, page d'accueil très professionnelle, avec des effets au défilement et des images ou vidéos libres ; pages ouvertes par ses boutons dans le même thème.

## D1 — Un seul récit

La page va du jour à la nuit : des tours en plein soleil (vidéo), l'application qui monte et s'approche en trois étapes, le feu de risque à essayer, les quatre marchés avec une photo chacun, le golfe de Tunis, puis le port de Hong Kong de nuit. Quatre étages épinglés : `product`, `markets`, `tunisia`, `reveal`. Remplace l'ADR-115 D2 pour la composition de l'ouverture ; la promesse et la capture simulée restent.

## D2 — Le défilement

- Le moteur de l'ADR-063 reste le seul : un gestionnaire de défilement, un observateur, des variables CSS.
- Les effets passent par `transform`, `opacity` et `clip-path` : aucun décalage de mise en page ni tâche longue (`home.spec.ts`).
- Avec moins d'animations, rien n'est épinglé, aucune vidéo n'est chargée et tout le contenu est visible.
- Les sections des pages d'entrée montent un peu en entrant dans l'écran (`animation-timeline: view()`), sans jamais changer d'opacité.

## D3 — Bodoni Moda revient pour les grands titres publics

h1, h2 et grandes pièces de la partie publique, dessin optique « 24 » : ses déliés gardent les virgules visibles. h3, h4, texte et commandes restent en Atkinson Hyperlegible, l'application aussi. Remplace l'ADR-114 D3 pour la partie publique. « En pleine lumière », signature du pied de page de l'accueil, est écrite à la main (Caveat Brush).

## D4 — Les médias

Licence Pexels, servis par le projet, crédités un à un sur la page des sources ; auteurs, adresses et transformations dans `docs/medias-accueil.md`.

## D5 — Contraste mesuré sur les pixels

Texte masqué, fond lu derrière chaque ligne, quatre images de la vidéo, à 1 440 et 390 px : 4,8:1 au moins pour le texte courant de l'ouverture, 4,2:1 pour son grand titre, 4,7:1 pour le titre de fin, 3,9:1 pour le vert du titre « Tunisie » (grand titre, 3:1 exigé).

## D6 — Les pages derrière les boutons

Même graisse de titre, mêmes arrondis, bouton visible pour « Places du monde », tours éclaircies derrière le titre des pages d'entrée (à partir de 1 024 px). Le panneau d'inscription passe à 32 rem : les deux champs du mot de passe s'alignent.

## Fichiers qui ne servent plus

La photo `papiers-de-cotation` reste dans le dépôt : à supprimer avec l'accord de l'utilisateur.
