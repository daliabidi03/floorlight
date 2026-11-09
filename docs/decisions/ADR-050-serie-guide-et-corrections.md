# ADR-050 — Série du 09/11/2026 : guide, corrections, connexion sociale, notifications

- **Statut :** accepté le 09/11/2026, décisions prises en autonomie (demande du 09/11/2026 : « décisions d'ingénieur senior avec ADR »).
- **Exigences :** EXT-45 à EXT-55.
- **Demande :** [`docs/demandes/2026-11-09-guide-et-corrections.md`](../demandes/2026-11-09-guide-et-corrections.md).

## D1 — Le guide de compréhension (EXT-45)

| Choix | Pourquoi |
|---|---|
| Un fichier Markdown, exporté en PDF par le même outil que le rapport (`task guide`, ou `task rapport` pour tout) | Une seule chaîne d'export, versions figées ; le guide seul s'exporte en une minute. |
| Sections enchaînées, sans saut de page par section | Le rapport ouvre chaque section sur une page ; le guide doit tenir en 20 pages : il en fait 18. |
| Chiffres relevés dans la base et le dépôt le 09/11/2026 (tables `ai.trend_models`, `ai.sentiment_runs`, `ai.asset_score_models`, `ai.agent_runs`, catalogue PostgreSQL) et dans les ADR | « Chaque fait vient du code, de la base ou des documents du dépôt ». |
| 10 captures neuves de la plateforme réelle, deux par ligne, dans `docs/rapport/captures/guide/` | La limite demandée ; deux par ligne gardent le guide court. Les comptes connectés gardent leur thème enregistré. |
| Capture de l'actuariat sur l'onglet « Provisions » | La liste des produits montrait des produits laissés par les parcours de test (voir la partie 5). |
| Diagramme des conteneurs (`c4-niveau-2.mmd`) mis à jour | Il disait encore « ai-service (Phase 7) » et ignorait les workers, Mailpit et la sauvegarde. |

**Écarté :** un guide en plusieurs fichiers (plus difficile à relire la veille de la soutenance) ; des captures de tous les écrans (au-delà des 10 demandées).
