-- Un client actif, une seule définition (EXT-242) : le 26/11/2026, le tableau de bord disait
-- « 236 aujourd'hui · 1 787 sur 7 jours », les statistiques 5 et 46, le suivi des apprenants
-- « Actifs 1 ». Trois populations et deux règles différentes.
--
-- 1. Les comptes d'essai sont marqués. Une adresse d'un domaine réservé aux essais (.test) fait un
--    compte d'essai dès l'inscription (V100) ; les comptes de l'histoire de démonstration
--    (`task seed`, « Trader (démo) »…) étaient créés par une autre voie, sans cette marque, et
--    passaient pour des clients réels. Même règle que le nettoyage des parcours : un compte qui
--    n'est pas un client synthétique et dont le nom finit par « (démo) ». Les comptes de parcours
--    anonymisés depuis V100 sans marque la reçoivent aussi (même règle que V100).
UPDATE users SET is_test_account = true
WHERE NOT is_demo AND NOT is_test_account
  AND (display_name LIKE '% (démo)'
       OR (account_type = 'CLIENT' AND status = 'DELETED' AND NOT EXISTS (
           SELECT 1 FROM audit_logs log
           WHERE log.action IN ('ACCOUNT_DELETED', 'USER_DELETED_BY_ADMIN')
             AND (log.target_id = users.id::text OR log.actor_id = users.id))));

-- 2. La dernière activité d'un client, écrite une seule fois : une action qu'il a faite lui-même
--    et que le journal a gardée (connexion comprise ; pas ce que la plateforme fait en son nom), ou
--    une activité de formation (leçon lue, quiz rendu, exercice vérifié), dans [from_at, to_at[.
--    Les statistiques (clients actifs) et le suivi des apprenants (dernière activité, « Actifs »)
--    la lisent toutes les deux.
CREATE FUNCTION core.client_last_activity(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (user_id UUID, last_activity_at TIMESTAMPTZ)
    LANGUAGE sql STABLE AS
$$
SELECT activity.user_id, max(activity.at)
FROM (
    SELECT log.actor_id AS user_id, log.occurred_at AS at FROM core.audit_logs log
    WHERE log.actor_roles <> '' AND log.occurred_at >= from_at AND log.occurred_at < to_at
    UNION ALL
    SELECT read.user_id, read.read_at FROM core.lesson_reads read
    WHERE read.read_at >= from_at AND read.read_at < to_at
    UNION ALL
    SELECT quiz.user_id, quiz.submitted_at FROM core.quiz_attempts quiz
    WHERE quiz.submitted_at >= from_at AND quiz.submitted_at < to_at
    UNION ALL
    SELECT exercise.user_id, exercise.checked_at FROM core.exercise_attempts exercise
    WHERE exercise.checked_at >= from_at AND exercise.checked_at < to_at
) activity
WHERE activity.user_id IS NOT NULL
GROUP BY activity.user_id
$$;

-- 3. Les clients actifs de chaque jour (la courbe des statistiques) lisent la même activité : une
--    action au journal ou une activité de formation, pas le journal seul.
DROP MATERIALIZED VIEW core.daily_client_activity;
DROP FUNCTION core.client_activity_by_day(TIMESTAMPTZ, TIMESTAMPTZ);

CREATE FUNCTION core.client_activity_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, is_test_account BOOLEAN, active_clients BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (activity.at AT TIME ZONE 'UTC')::date, account.is_demo, account.is_test_account,
       count(DISTINCT activity.user_id)
FROM (
    SELECT log.actor_id AS user_id, log.occurred_at AS at FROM core.audit_logs log
    WHERE log.actor_roles <> '' AND log.occurred_at >= from_at AND log.occurred_at < to_at
    UNION ALL
    SELECT read.user_id, read.read_at FROM core.lesson_reads read
    WHERE read.read_at >= from_at AND read.read_at < to_at
    UNION ALL
    SELECT quiz.user_id, quiz.submitted_at FROM core.quiz_attempts quiz
    WHERE quiz.submitted_at >= from_at AND quiz.submitted_at < to_at
    UNION ALL
    SELECT exercise.user_id, exercise.checked_at FROM core.exercise_attempts exercise
    WHERE exercise.checked_at >= from_at AND exercise.checked_at < to_at
) activity
JOIN core.users account ON account.id = activity.user_id AND account.account_type = 'CLIENT'
GROUP BY 1, 2, 3
$$;

CREATE MATERIALIZED VIEW core.daily_client_activity AS
SELECT * FROM core.client_activity_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_client_activity_key ON core.daily_client_activity (day, is_demo, is_test_account);

-- 4. Les autres jours clos des statistiques gardent la population de chaque compte au moment du
--    calcul : recalculés avec les nouvelles marques, jusqu'au début du jour UTC (ni trou ni double
--    compte).
REFRESH MATERIALIZED VIEW core.daily_order_activity;
REFRESH MATERIALIZED VIEW core.daily_trading_volume;
REFRESH MATERIALIZED VIEW core.daily_risk_alerts;
REFRESH MATERIALIZED VIEW core.daily_audited_actions;
UPDATE core.statistics_refreshes SET closed_until = date_trunc('day', now(), 'UTC'), refreshed_at = now()
WHERE id = 1;
