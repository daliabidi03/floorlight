-- Les 15 requêtes qui ont pris le plus de temps depuis la dernière remise à zéro du suivi
-- (task db:slow-queries, ADR-018 D1). Remise à zéro : SELECT extensions.pg_stat_statements_reset();
SELECT r.rolname AS role,
       s.calls AS appels,
       round(s.total_exec_time::numeric) AS total_ms,
       round(s.mean_exec_time::numeric, 2) AS moyenne_ms,
       round(s.max_exec_time::numeric, 1) AS max_ms,
       s.rows AS lignes,
       left(regexp_replace(s.query, '\s+', ' ', 'g'), 120) AS requete
FROM extensions.pg_stat_statements s
JOIN pg_roles r ON r.oid = s.userid
ORDER BY s.total_exec_time DESC
LIMIT 15;
