# ADR-043 — Toutes les places boursières du monde

- **Statut :** accepté le 07/11/2026 (lot 3, décisions prises en autonomie, à relire par l'utilisateur).
- **Exigences :** EXT-24, EXT-25, EXT-26.
- **Documents liés :** [ADR-010](ADR-010-sources-temps-reel.md), [ADR-016](ADR-016-catalogue-de-500-instruments.md).

## D1 — D'où vient la liste

`data/seeds/places/construire_places.py` lit la liste ISO 10383 et la page des membres de la WFE, et s'arrête si un code MIC n'existe pas ou si un membre a disparu. `table_des_places.py` relie les deux : c'est la seule partie choisie par Floorlight (fuseau, calendrier, indice principal). Le fichier produit, `places_du_monde.json`, est relu par la migration 0046 : aucune place n'est écrite à la main dans la base.

**Résultat du 07/11/2026 : 115 places.** Les membres de la WFE sans lieu de marché (dépositaires, chambres de compensation) ne sont pas repris.

## D2 — Une place sans horaires reste listée

La bibliothèque `exchange_calendars` couvre 62 places sur 115. Pour les 53 autres, l'écran affiche « Horaires non connus », et ne dit jamais « fermée » par défaut. Quatre calendriers de la bibliothèque ne passent pas sur la version de pandas utilisée (Athènes, Belgrade, Chypre, Tel-Aviv) : leurs places sont dans ce cas.

**Écarté :** recopier des horaires à la main depuis 53 sites, sans jours fériés ni mise à jour.

## D3 — Un indice sans horaires de place n'a pas d'instrument

Un indice n'entre au catalogue que si Yahoo Finance le cote et si sa place a des horaires : sans eux, Floorlight ne saurait pas dire si le cours est du jour. **23 nouveaux indices** sont importés. Les autres indices principaux sont nommés sur la fiche de leur place, avec la raison.

**Écart à la demande :** « ce qui n'a pas de source gratuite est simulé et étiqueté ». Aucun indice sans source n'est simulé : il n'existe pas de niveau de départ vérifié, et en inventer un contredirait la règle d'or 19. Le fait est dit sur la fiche.

## D4 — Les composants

Une liste de composants existe pour neuf indices (ADR-016 D1). Aucune autre n'est importée : les fournisseurs vendent ces listes. La fiche de la place le dit. Le Nikkei 225 renvoie au TOPIX Core30, seule liste libre.

## D5 — Coordonnées et prix

Coordonnées : Natural Earth, comme la planète (2 villes sans correspondance restent hors de la carte). Prix : mêmes règles qu'ADR-010, délai non publié pour les nouveaux indices.
