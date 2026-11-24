-- Les portefeuilles d'exemple à retirer (EXT-240, ADR-107 D4, AUD-01) : ceux qui ont au moins une
-- exécution faite hors du mode réel. Deux preuves, sans rien deviner :
-- 1. la source enregistrée du prix (depuis le 18/11/2026) est Simulé ou Rejeu historique ;
-- 2. sans source enregistrée, l'exécution a eu lieu pendant une période où le journal d'audit chaîné
--    dit que le moteur n'était pas en Réel différé (changements « SIMULATION_SETTINGS_CHANGED »),
--    la méthode de l'audit (docs/audit/ext238/preuves/scripts/mode-exec2.sql).
-- Avant le premier changement inscrit, le mode n'est pas connu : rien n'est retiré sur cette base.
-- Le fil des prix suit un changement 3 à 4 secondes après son inscription : une période hors du mode
-- réel est prolongée de 10 secondes (retirer un exemple de trop est sans risque : il est remplacé).
--
-- Lecture seule, rejouable : un portefeuille retiré n'est plus lu (retired_at), son remplaçant n'a
-- que des exécutions réelles. Sortie : « identifiant du portefeuille:identifiant du titulaire ».

WITH changes AS (
    SELECT (details ->> 'occurredAt')::timestamptz AS at,
           split_part(details ->> 'mode', ' → ', 2)  AS mode_after
    FROM core.audit_logs
    WHERE action = 'SIMULATION_SETTINGS_CHANGED' AND details ? 'mode'
),
periods AS (
    SELECT at AS starts, lead(at) OVER (ORDER BY at) AS ends, mode_after FROM changes
)
SELECT DISTINCT p.id || ':' || p.owner_id
FROM core.portfolios p
JOIN core.executions e ON e.portfolio_id = p.id
WHERE p.kind = 'EXAMPLE'
  AND p.retired_at IS NULL
  AND (e.price_source IN ('SIMULATED', 'HISTORICAL_REPLAY')
    OR (e.price_source IS NULL AND EXISTS (
        SELECT 1
        FROM periods r
        WHERE r.mode_after <> 'REAL_DELAYED'
          AND e.executed_at >= r.starts
          AND (r.ends IS NULL OR e.executed_at < r.ends + interval '10 seconds'))));
