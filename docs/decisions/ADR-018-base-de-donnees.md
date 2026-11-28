# ADR-018 — Base de données : suivi des requêtes, partitions, index, statistiques (étape E2)

- **Statut :** accepté le 30/10/2026. Partitions des bougies (D2) et rétention (D7) **validées par l'utilisateur le 31/10/2026** ; la rétention est construite le même jour.
- **Exigences concernées :**
  - NFR-01 (API p95 < 300 ms) ;
  - NFR-05 (observabilité) ;
  - SEC-04 et SEC-07 (ajout seul, chaîne d'audit) ;
  - NFR-11 (compatibilité Supabase).
  - Elle prépare ADM-11 et ADM-12 (statistiques, supervision ; étape E3).
- **Liens :**
  - [ADR-002](ADR-002-architecture.md) D9 : un schéma et un rôle par service ;
  - [ADR-006](ADR-006-mise-en-ligne.md) §4 : Supabase, PostgreSQL 17 ;
  - [ADR-012](ADR-012-trading-portefeuille-risque.md) : trading, risque ;
  - [ADR-017](ADR-017-clients-de-demonstration.md) : clients de démonstration ;
  - [modèle de données](../modele-de-donnees.md).

## Contexte

Après l'étape E1, la base locale porte 200 clients et six mois d'historique :

| Table | Lignes | Taille | Croissance |
|---|---|---|---|
| `market.candles` | 1 827 000 | 462 Mo | historique quotidien figé depuis 2007 (1 585 000 lignes), plus environ 25 000 bougies d'une minute par jour (purgées après 7 jours) |
| `core.audit_logs` | 23 000 | 13 Mo | 1 500 à 2 200 entrées par mois pour 200 clients, en ajout seul |
| `core.event_publication` | 15 000 | 10 Mo | une ligne par événement, jamais effacée |
| `core.refresh_tokens` | 12 000 | 6 Mo | une ligne par connexion ou rafraîchissement, jamais effacée |
| `core.executions` | 5 300 | 2 Mo | 440 à 780 par mois pour 200 clients, en ajout seul |

Jusqu'ici, rien ne mesurait les requêtes lentes, et aucune table n'était partitionnée.

## D1 — Suivi des requêtes : `pg_stat_statements`

- **Activation :**
  - la bibliothèque est chargée au démarrage du serveur (`shared_preload_libraries`, `docker-compose.yml`) ;
  - l'extension est créée dans le schéma `extensions`, **comme chez Supabase**, où elle est active par défaut.
- **Un seul fichier**, `infra/postgres/init/02-suivi-des-requetes.sql`, sans effet s'il est déjà appliqué :
  - l'image officielle l'exécute à la création du volume ;
  - `task up` le rejoue (`task db:query-tracking`) pour les volumes déjà créés.
- **Lecture :** `task db:slow-queries` affiche les 15 requêtes qui ont pris le plus de temps, avec appels, moyenne, maximum et lignes.
  - L'écran de supervision (ADM-12, étape E3) les lira par core-api.
  - Le droit de lecture de core-api (`pg_read_all_stats`) sera ajouté avec cet écran.
- **Mesure du 30/10/2026** (dix minutes, plateforme en marche, huit parcours réels) :
  - aucune requête ne dépasse 1,2 ms en moyenne, sauf deux :
    - le classement des indicateurs macroéconomiques : 5,2 ms, 15 appels ;
    - la vérification complète de la chaîne d'audit : 50 ms, un appel.
  - La plus coûteuse au total est la lecture des clôtures du risque : 1 868 appels, 1,1 ms en moyenne.

## D2 — Partitions par période

**Pourquoi partitionner à ces volumes :**

- Vieillir les données sans `DELETE` :
  - les exécutions et le journal d'audit sont en ajout seul, et aucune ligne ne peut en être effacée ;
  - une partition par mois pourra un jour être détachée, puis archivée en bloc, sans toucher aux autres.
- Lire moins : une requête bornée dans le temps ne lit que les partitions concernées. Par exemple :
  - la recherche du journal par période ;
  - les statistiques du jour (étape E3), qui ne lisent que la partition du mois.
- Les index de chaque partition restent petits.

**Découpage :**

| Table | Clé | Partitions |
|---|---|---|
| `core.executions` | `executed_at` | `executions_before_2026` (archive), une par mois depuis `executions_2026_01`, `executions_default` |
| `core.audit_logs` | `occurred_at` | `audit_logs_before_2026`, une par mois depuis `audit_logs_2026_01`, `audit_logs_default` |
| `market.candles` | `open_time` | `candles_before_2007`, **une par année de 2007 à 2025**, une par mois depuis `candles_2026_01`, `candles_default` |

Les mois sont comptés en UTC (CLAUDE.md §3).

**Validé par l'utilisateur le 31/10/2026** : une partition par année avant 2026, puis une par mois.

**Pourquoi des années pour l'historique des bougies :** mesuré le 30/10/2026 sur une copie des 1,8 million de bougies (`EXPLAIN` exécuté 30 fois, médiane et 95e centile) :

| Requête réelle de market-engine | Sans partition | Un mois par partition depuis 2007 (242) | Années puis mois (33) |
|---|---|---|---|
| Clôtures du risque (60 instruments × 252 jours) | 14,6 / 17,0 ms | **546 / 670 ms** | 15,1 / 17,4 ms |
| 500 dernières bougies journalières (graphique) | 1,08 / 1,18 ms | 5,04 / 8,03 ms | 1,75 / 1,89 ms |
| 300 dernières bougies d'une minute | 0,43 / 0,88 ms | 2,54 / 6,70 ms | 0,65 / 0,80 ms |
| Fenêtre de 30 jours du rejeu | 2,80 / 4,17 ms | 9,86 / 13,50 ms | 4,43 / 5,50 ms |
| Bornes de l'historique (tout lire) | 66 / 85 ms | 93 / 106 ms | 79 / 91 ms |
| Écriture d'une bougie | 0,09 / 0,15 ms | 0,09 / 0,16 ms | 0,09 / 0,15 ms |

- La lecture des clôtures du risque parcourt 120 séries une à une, et chacune repasse par toutes les partitions.
- La lecture des bornes de l'historique ne sert plus à aucune requête depuis la migration 0027 : la table `history_ranges`, écrite avec l'historique, les donne (commit `8942811`).
- Avec 242 partitions, cette lecture dépasserait seule le budget de NFR-01.
- L'historique d'avant 2026 ne change plus : une partition par année suffit à le ranger.

**Création d'avance :**

- `core.extend_monthly_partitions` et `market.extend_monthly_partitions` créent les mois manquants, de janvier 2026 au troisième mois à venir.
- core-api les crée au démarrage, puis chaque nuit à 00:05 UTC (`MonthlyPartitions`).
- Le fil des prix les crée chaque heure, avec la purge des bougies en direct (`prepare_upcoming_months`).
- Trois mois d'avance laissent le temps de réparer une tâche arrêtée.

**Migration** (core-api V32, market-engine 0028) :

1. L'ancienne table est renommée.
2. La table partitionnée prend son nom, ses colonnes, ses contraintes et ses index.
3. Les lignes sont recopiées telles quelles.
4. L'ancienne table est retirée.

Le journal garde ses identifiants, sa séquence, ses horodatages et ses hash.

Vérifié le 30/10/2026 sur la base locale, écritures arrêtées :

- empreintes MD5 identiques avant et après pour les 5 286 exécutions, les 23 184 entrées du journal et les 1 585 308 bougies d'historique ;
- vérification de la chaîne d'audit intacte (23 236 lignes, après reprise) ;
- partitions par défaut vides.

**Écartés :**

- **Un mois par partition depuis 2007** : 37 fois plus lent sur la lecture du risque (mesure ci-dessus).
- **pg_partman** : absent de l'image officielle de PostgreSQL. Une fonction PL/pgSQL d'une trentaine de lignes suffit, et chacun peut la lire.
- **Partitionner `market.candles` par série ou par pas de temps** : la purge des bougies en direct resterait un `DELETE`, et la lecture du risque mêle deux séries.

## D3 — Garanties conservées

- **Ajout seul (SEC-04, SEC-07) :**
  - les déclencheurs par ligne qui refusent `UPDATE` et `DELETE` passent d'eux-mêmes à chaque partition ;
  - le déclencheur `TRUNCATE`, lui, ne passe pas : la fonction de création l'ajoute à chaque nouvelle partition des deux tables de core-api.
  - Testé sur la partition du mois (`MonthlyPartitionsIntegrationTest`).
- **Unicité :**
  - PostgreSQL n'accepte une contrainte d'unicité sur une table partitionnée que si elle contient la clé de partitionnement ;
  - les clés primaires deviennent donc `(id, executed_at)` et `(id, occurred_at)`.
  - L'unicité de `executions.id` et de `audit_logs.hash` dans toutes les partitions est gardée par deux déclencheurs à l'insertion, appuyés sur un index de chaque partition.
  - Les ajouts au journal passent un par un (verrou consultatif de la chaîne) : pas de course possible.
  - Testé : le même identifiant ou le même hash, un autre mois, est refusé.
- **Hibernate** valide toujours le schéma (`ddl-auto: validate`) : il voit les tables partitionnées comme des tables.

## D4 — Partition par défaut : un filet, qui doit rester vide

- Une ligne d'un mois sans partition va dans la partition par défaut au lieu d'être refusée : aucune écriture ne peut échouer faute de partition.
- Si des lignes d'un mois y sont déjà, la partition de ce mois n'est pas créée.
  - L'ajout seul interdit de les déplacer : PostgreSQL ne crée pas une partition dont les lignes sont dans la partition par défaut.
  - La fonction le signale (`WARNING`) et passe au mois suivant.
  - Testé : `aMonthAlreadyInTheDefaultPartitionStaysThereInsteadOfFailing`, et son pendant dans market-engine.
- L'écran de supervision (ADM-12, étape E3) affichera le nombre de lignes de chaque partition par défaut.

## D5 — Index adaptés

**Méthode :**

1. `pg_stat_statements` (D1) : quelles requêtes prennent le plus de temps.
2. Le catalogue : les clés étrangères dont aucun index ne commence par la colonne.
3. `pg_stat_user_tables` : les tables lues en entier, et combien de fois.

**Constat :**

- Les index en place sont déjà ciblés : protections vivantes, positions ouvertes, ordres en attente, alertes ouvertes.
- Les lectures intégrales les plus nombreuses portent sur de petites tables. Une lecture complète y coûte moins qu'un passage par l'index :
  - `market.instruments`, 1 082 lignes, 0,08 ms ;
  - `market.macro_indicators`, 3 772 lignes ;
  - `core.risk_limits`, 698 lignes, lues en entier par la veille du risque.

- Les requêtes de l'API les plus lentes vues par la CI étaient celles des réglages du moteur : 0,4 à 2,5 s, parce qu'elles regroupaient tout l'historique. Elles sont corrigées par la table `market.history_ranges` (migration 0027) : 14 ms à travers le gateway.

**Ajouté (V33) :**

- `protections (opening_order_id)` : après chaque exécution, core-api cherche la protection qui attend la position de l'ordre.
- Sans index, toute la table est lue : 1 170 lignes aujourd'hui, environ 1 100 de plus à chaque rejeu des clients de démonstration.

**Non ajoutés :** les clés étrangères vers les petites tables de référence (rôles, permissions, sources de données, places), dont aucune ligne n'est jamais supprimée.

## D6 — Vues matérialisées des statistiques (construites à l'étape E3)

Les statistiques globales (ADM-11) sont construites avec leurs écrans, en tranche verticale (règle d'or 14) :

- clients actifs ;
- ordres et volumes par jour ;
- instruments les plus traités ;
- répartition des performances.

Le principe est décidé ici :

- **Jours clos** : dans des vues matérialisées, par exemple :
  - activité par jour ;
  - volumes par jour, instrument et devise ;
  - clients actifs par jour.
  - Clients de démonstration et clients réels y sont séparés (`users.is_demo`).
  - Elles sont rafraîchies sans bloquer les lectures (`REFRESH MATERIALIZED VIEW CONCURRENTLY`, avec un index unique) : chaque nuit, et après un rejeu de démonstration.
- **Journée en cours** : calculée en direct, sur la seule partition du mois (D2), pour le temps réel.
- **Écarté** : rafraîchir toute la vue chaque minute. Le coût croîtrait avec tout l'historique, pour ne changer que la journée en cours.

## D7 — Rétention des données techniques (validée le 31/10/2026, construite le même jour)

Deux tables techniques croissaient sans limite. L'utilisateur a validé leur purge le 31/10/2026 : automatique, auditée, testée, sans jamais toucher aux tables en ajout seul ni au journal d'audit.

| Table | Contenu | Règle | Où |
|---|---|---|---|
| `core.event_publication` | événements internes déjà traités (Spring Modulith) ; aucun n'est une donnée métier ni une trace d'audit | effacer ceux **traités** depuis plus de **7 jours** ; une publication non traitée (sans date de fin) n'est jamais effacée, elle sera rejouée | `CompletedEventPurge` (module `shared`) |
| `core.refresh_tokens` | jetons de rafraîchissement, y compris expirés | effacer ceux **expirés** depuis plus de **30 jours** ; un jeton encore désigné comme successeur par un jeton gardé reste (clé étrangère) | `ExpiredSessionPurge` (module `identity`) |

- **Chaque nuit à 00:20 UTC** (`floorlight.retention.cron`), après la création des partitions (00:05) et le rafraîchissement des statistiques (dans les cinq minutes après minuit, ADR-109 D22). Durées réglables : `floorlight.retention.completed-events` (7 j), `floorlight.retention.expired-sessions` (30 j).
- **Auditée** : chaque purge qui efface au moins une ligne inscrit « Données techniques expirées effacées » (`TECHNICAL_DATA_PURGED`) au journal, avec la table, le nombre de lignes et la durée de rétention. Une purge sans rien à effacer ne l'écrit pas (une ligne par nuit vide n'apprendrait rien), mais elle est journalisée dans les logs.
- **Index d'abord** (V37) : `refresh_tokens (successor_id)`, partiel (seuls les jetons remplacés en ont un). Sans lui, chaque suppression relirait toute la table pour vérifier la clé étrangère.
- **Une requête SQL plutôt que `CompletedEventPublications.deletePublicationsOlderThan`** : la méthode de Spring Modulith ne rend pas le nombre de lignes effacées, que l'audit inscrit. La requête suit la même règle (date de fin dépassée).
- **Jamais touchés** : exécutions, mouvements de liquidités, mesures de risque, journal d'audit (ajout seul, SEC-04, SEC-07).
- **Tests** (`RetentionPurgeIntegrationTest`, vrai PostgreSQL) : jetons expirés depuis 31, 35 et 36 jours effacés (une chaîne entière d'un coup) ; expiré depuis 29 jours, actif, et successeur encore désigné, gardés ; événement traité il y a 8 jours effacé, il y a 6 jours ou non traité gardé ; une entrée d'audit par purge utile ; une purge vide n'écrit rien, et le journal, les exécutions et les mouvements de liquidités gardent toutes leurs lignes.

## Conséquences

- **PostgreSQL 17 suffit** (ADR-006 : Supabase) :
  - colonnes d'identité sur une table partitionnée (journal d'audit) : PostgreSQL 17 ;
  - déclencheurs `BEFORE` par ligne sur une table partitionnée : PostgreSQL 13 ;
  - aucune fonction propre à PostgreSQL 18.
- **Le nombre de partitions croît de 12 par an et par table.**
  - Vers 2030 (une soixantaine de mois), regrouper les mois clos d'une année en une partition (détacher, recopier, rattacher) ;
  - `MERGE PARTITIONS` n'existe pas en PostgreSQL 17.
- **Une requête sans borne de temps lit toutes les partitions** (par leurs index). Mesuré : 1,08 → 1,75 ms pour les 500 dernières bougies journalières.
  - Sur la plateforme en marche, la lecture des clôtures du risque passe de 1,13 à 1,93 ms en moyenne, sur 47 000 appels, dont la veille des 855 portefeuilles. C'est bien dans le budget de NFR-01 (`task db:slow-queries`, 30/10/2026).
- **La taille ne change pas.** L'offre gratuite de Supabase limite la base à 500 Mo, et les bougies en occupent 462 en local. C'est un sujet de la Phase 2B (ADR-006).
- **Migrer une base déjà remplie bloque l'écriture des bougies pendant la recopie** : 24 s mesurées pour 1,8 million de bougies, une seule fois. Le fil des prix reprend ensuite.

## Commandes

| Commande | Effet |
|---|---|
| `task db:slow-queries` | les 15 requêtes les plus coûteuses depuis la dernière remise à zéro |
| `task db:query-tracking` | activer le suivi sur une base déjà créée (lancé par `task up`) |
