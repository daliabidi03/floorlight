# Calendriers des places ajoutées à l'étape D

`generer_calendriers.py` produit `services/market-engine/alembic/data/calendriers_nouvelles_places_2026_2027.json` : jours fermés et séances écourtées de 2026 et 2027 des 9 places ajoutées par l'étape D (ADR-016 D5).

- **Source :** bibliothèque `exchange_calendars` 4.13.2 (licence Apache-2.0), calendriers XLON, XMIL, XMAD, XBRU, XHEL, XNYS (Cboe BZX) et IEPA (contrats d'ICE Futures U.S.).
- **Relevé le :** 30/10/2026.
- **Transformations :** jours ouvrés (lundi-vendredi) moins les séances de la bibliothèque = jours fermés ; clôtures anticipées converties en heure locale de la place.
- **Usage :** la bibliothèque n'est utilisée que par ce script, hors des projets du dépôt :

  ```sh
  uvx --from exchange_calendars==4.13.2 python generer_calendriers.py sortie.json
  ```

  Le fichier produit est identique à celui de la migration 0026.
