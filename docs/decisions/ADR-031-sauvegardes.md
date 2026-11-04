# ADR-031 — Sauvegardes et restauration de la base

- **Statut :** accepté le 04/11/2026 (demande de l'utilisateur, après l'incident du même jour).
- **Exigences concernées :** NFR-07 (installation et exploitation), SEC-04 (journal d'audit), règle d'or 10 (prudence).
- **Liens :** journal de bord, entrée « Incident : disque Docker recréé » ; [ADR-002](ADR-002-architecture.md) D9 (un schéma par service).

## Contexte

Le 04/11/2026, deux incidents se sont suivis. Le disque du poste s'est rempli : Docker s'est arrêté et le fichier AOF de Redis a été abîmé. Puis la réduction de la limite de disque dans Docker Desktop a recréé un disque vide : tous les volumes ont disparu, PostgreSQL et MLflow compris. Aucune sauvegarde n'existait.

Une sauvegarde rangée dans un volume Docker aurait disparu avec lui : elle doit vivre hors de Docker.

## D1 — Où et quoi

Dossier `backups/` à la racine du dépôt, sur le disque du poste, ignoré par git. Un sous-dossier horodaté par sauvegarde : `pg_dump` compressé de chacun des schémas `core`, `market`, `ai` et `risklab`, la base et les artefacts de MLflow, un manifeste et les sommes de contrôle. Les 7 dernières sont gardées. Redis n'est pas sauvegardé : il ne contient que des données que les flux réécrivent (derniers cours, signaux de vie).

**Limite :** `backups/` est sur le même disque que Docker. Il protège d'un effacement de Docker, pas d'une panne du Mac : une copie ailleurs reste nécessaire pour cela. Les sauvegardes contiennent des données personnelles chiffrées et des mots de passe hachés ; les lire demande les clés de `.env`, à garder à part.

## D2 — Un service `backup` plutôt qu'un script du poste

| Option | Pour | Contre |
|---|---|---|
| **Service Compose, image PostgreSQL (retenue)** | même version de `pg_dump` que le serveur ; identique sous macOS, Linux et Windows ; sauvegarde quotidienne « tant que la plateforme tourne » sans planificateur système | un conteneur de plus, inactif presque tout le temps |
| Script Python sur le poste + `launchd` / `cron` | pas de conteneur | propre à chaque système, version de `pg_dump` à gérer |
| Sauvegarde intégrée à `core-api` | déclenchable depuis l'interface | un service métier aurait les droits sur tous les schémas, contraire à l'ADR-002 D9 |

## D3 — Cohérence : un seul instantané

`pg_dump` lit les quatre schémas dans un même instantané PostgreSQL (`pg_export_snapshot`). Quatre lectures séparées pourraient couper un ordre de `core` de ses données dans `market`. L'empreinte de contrôle est calculée dans ce même instantané.

## D4 — Restauration en une transaction, puis comparaison

Les fichiers sont d'abord contrôlés (sommes de contrôle) et lus en entier, puis tous les schémas sont remplacés dans une seule transaction : au moindre échec, la base reste telle qu'elle était. La lecture préalable est indispensable : dans un tuyau, `psql` ne voit pas un échec de `pg_restore` et validerait une restauration partielle (défaut trouvé à la relecture et couvert par `test-refusal.sh`). Une sauvegarde de sécurité est prise avant, et elle ne peut pas chasser celle qu'on restaure. Après restauration, les comptes (avec leur mot de passe haché) et le journal d'audit sont comparés ligne à ligne au contenu sauvegardé. `task db:restore:test` prouve le tout de bout en bout, en CI compris : refus de trois sauvegardes abîmées sans toucher à la base, base vidée, restauration, vraie connexion, chaîne d'audit recalculée par `core-api`.

**Statistiques.** Une base restaurée n'a aucune statistique de planificateur, et l'autovacuum n'analyse jamais les tables partitionnées parentes comme `candles`. Sans elles, `GET /portfolios/{id}/risk` montait à 529 ms au 95e centile ; après `ANALYZE`, il repasse sous le budget de 300 ms, sur la même machine et sous la même charge. `restore.sh` lance donc `ANALYZE`, comme `task data:import` et `task seed:demo` (`task db:analyze`).

## D5 — Quand

- **À la demande :** `task db:backup`.
- **Avant une migration :** `task up` sauvegarde s'il existe une migration que la dernière sauvegarde n'a pas connue. Sauvegarder à chaque `task up` aurait vite chassé les bonnes sauvegardes, avec 7 places seulement.
- **Avant une purge ou un remplacement de données :** `task seed:demo`, `task seed:demo:reset`, `task data:import`, `task db:restore`.
- **Chaque jour :** le service `backup` vérifie chaque heure ; il attend une heure après le démarrage, le temps que les migrations soient finies.

## Conséquences

- La documentation ne conseille plus `docker compose down -v` sans sauvegarde préalable.
- Il ne faut jamais réduire la taille du disque virtuel de Docker Desktop (CLAUDE.md, règle d'or 10).
