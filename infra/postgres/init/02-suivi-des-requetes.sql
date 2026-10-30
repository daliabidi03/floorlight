-- Suivi des requêtes lentes (ADR-018 D1) : pg_stat_statements, dans le schéma `extensions`
-- comme chez Supabase (NFR-11). La bibliothèque est chargée au démarrage du serveur
-- (shared_preload_libraries, docker-compose.yml).
-- Sans effet s'il est déjà appliqué : exécuté à la création du volume par l'image officielle,
-- puis à chaque `task up` pour les volumes déjà créés.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions;
