-- Les messages d'information (« already exists, skipping ») ne disent rien d'utile ici
SET client_min_messages = warning;

-- Suivi des requêtes lentes (ADR-018 D1) : pg_stat_statements, dans le schéma `extensions`
-- comme chez Supabase (NFR-11). La bibliothèque est chargée au démarrage du serveur
-- (shared_preload_libraries, docker-compose.yml).
-- Sans effet s'il est déjà appliqué : exécuté à la création du volume par l'image officielle,
-- puis à chaque `task up` pour les volumes déjà créés.
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions;

-- Droits de core-api pour la console d'administration (ADR-019). Le rôle n'existe pas dans la
-- base des tests (Testcontainers), qui se connecte en superutilisateur.
--   - Supervision (ADM-12) : lire les requêtes de tous les services ; lecture seule des
--     statistiques, aucune donnée des autres schémas.
--   - Statistiques (ADM-11) : REFRESH MATERIALIZED VIEW CONCURRENTLY compare l'ancienne et la
--     nouvelle vue dans une table temporaire ; 01-schemas-and-roles.sh retire ce droit à tous.
DO
$$
BEGIN
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'core_app') THEN
        GRANT USAGE ON SCHEMA extensions TO core_app;
        GRANT pg_read_all_stats TO core_app;
        EXECUTE format('GRANT TEMPORARY ON DATABASE %I TO core_app', current_database());
    END IF;
END
$$;
