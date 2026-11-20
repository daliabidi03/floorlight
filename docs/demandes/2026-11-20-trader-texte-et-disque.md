# Demande du 20/11/2026 (soir) — Texte du tableau de bord trader et place sur le disque

Identifiant : EXT-211. Décisions : ADR-099.

> Dashboard trader : réduis le texte visible d'au moins 50 % sans retirer de donnée.
> Regroupe Watchlist / Positions / Dernières transactions dans un seul panneau à onglets,
> déplace toute phrase explicative dans une bulle ⓘ, et garde un titre de 4 mots maximum par case.
> Mesure les mots avant/après, mêmes vérifications que la PR 3, puis merge seulement si tout est vert.
> J'autorise la suppression des étiquettes retour-ext161 et des images sans étiquette non utilisées.
> Garde latest, en-ligne-ext201, retour-ext201 et toute image utilisée par un conteneur.
> docker rmi sans -f, puis docker image prune -f et docker builder prune -f. Affiche l'espace avant/après.
