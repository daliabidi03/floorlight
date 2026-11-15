# ADR-085 — Disque et construction des images : une famille à la fois, retour toujours possible

- **Statut :** accepté le 15/11/2026, sur décision de l'utilisateur ([`docs/demandes/2026-11-15-disque-et-fin-de-serie.md`](../demandes/2026-11-15-disque-et-fin-de-serie.md)), avec les décisions prises en autonomie notées plus bas.
- **Prolonge :** ADR-032 (vérification locale), règle de la journée du 12/11/2026 (CLAUDE.md §14).

## Contexte

Dans la nuit du 14 au 15/11, l'étape `build` de `task check` (série EXT-106) a échoué sur l'image du gateway : « no space left on device » **dans le disque de 40 Go de Docker**. Il contenait 14,7 Go d'images, 4,7 Go de volumes et 11,4 Go de cache de construction, avec le Mac à 5 Go libres.

La reconstruction d'ai-service avait pris 7 Go à elle seule : ses couches (PyTorch) n'étaient pas reprises du cache. La plateforme n'a pas bougé.

## Décisions de l'utilisateur

1. `docker builder prune --all -f` (cache de construction seulement) est permis à tout moment.
2. Les images de retour d'EXT-105 peuvent être supprimées, si chaque service garde l'étiquette de retour de l'image qui tourne.
3. Jamais les volumes, jamais `docker system prune`.
4. **Règle de construction**, ajoutée à CLAUDE.md §14 :
   - une famille d'images à la fois ;
   - `docker builder prune -f` entre deux familles ;
   - 15 Go libres avant chaque famille ;
   - arrêt propre sous 6 Go pendant une construction.

## Décisions prises à ta place

- **D1 — Une étiquette de retour pour l'image en service, pour chaque service** (`:en-ligne-ext106`).
  - Ai-service, core-api, market-engine et risk-lab tournaient sur des images qui n'avaient plus d'entrée propre : la reconstruction de la nuit avait déplacé `:latest`, et les purges ont effacé l'entrée d'image (les conteneurs gardent leurs fichiers).
  - Leur équivalent exact existe : les images reconstruites cette nuit **sur le même code** (`fa60c780`, qui ne diffère de `2432ca12` vérifié que par des documents). Elles portent l'étiquette de retour.
  - Web et gateway : l'étiquette pointe sur l'image qui tourne.
  - Ensuite seulement, les quatre étiquettes `avant-ext105*` (core-api, web) ont été supprimées : aucune ne pointait sur une image en service.
  - Résultat : 22,7 Go libres sur le Mac, cache de construction à zéro.
- **D2 — L'étape `build` finie en journée (dimanche après-midi)**, famille par famille, malgré la règle de la journée du 12/11.
  - La demande du 15/11, postérieure, demande de la finir maintenant.
  - La règle du 12/11 visait le risque de remplir le Mac en une construction (incident du 12/11) : la nouvelle règle (15 Go avant chaque famille, arrêt sous 6 Go) le couvre.
  - Les images déjà construites cette nuit sur le même code ne sont pas reconstruites : ai-service, risk-lab, market-engine, core-api.
  - Restent : gateway, web, backup, oidc-fake, les quatre images de la famille market-engine, risk-jobs et ai-jobs.
- **D3 — Un surveillant de disque pendant chaque construction.** Le script mesure le Mac toutes les 5 secondes et interrompt la construction proprement (signal d'interruption) sous 6 Go. Sous 15 Go avant une famille, il purge, attend une minute, réessaie, dix fois au plus. Le journal de chaque construction est gardé.

## Conséquences

- Le retour en une commande reste possible pour chaque service : `docker tag floorlight-<service>:en-ligne-ext106 floorlight-<service>:latest`, puis `docker compose up -d --no-build <service>`.
- La construction suivante de chaque famille repart sans cache : plus longue la première fois, puis normale.
