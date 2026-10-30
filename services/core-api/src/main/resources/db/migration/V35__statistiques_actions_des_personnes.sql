-- Statistiques (ADM-11, ADR-019) : seules les actions faites par une personne comptent.
-- Le journal inscrit aussi, au nom du propriétaire, ce que la plateforme fait pour lui plus tard,
-- hors de toute requête (sans rôle, actor_roles vide) : exécution d'un ordre en attente,
-- déclenchement d'une protection, expiration. Un client dont seule une protection s'est déclenchée
-- n'a pas utilisé la plateforme ce jour-là. Ce qui se passe pendant sa requête (un ordre au marché
-- passé puis exécuté) porte son rôle et compte.
-- Mêmes signatures : les vues des jours clos en dépendent et sont recalculées au rafraîchissement.

CREATE OR REPLACE FUNCTION core.client_activity_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, active_clients BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (log.occurred_at AT TIME ZONE 'UTC')::date, account.is_demo, count(DISTINCT log.actor_id)
FROM core.audit_logs log
JOIN core.users account ON account.id = log.actor_id AND account.account_type = 'CLIENT'
WHERE log.occurred_at >= from_at AND log.occurred_at < to_at AND log.actor_roles <> ''
GROUP BY 1, 2
$$;

CREATE OR REPLACE FUNCTION core.audited_actions_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, action TEXT, actions BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (log.occurred_at AT TIME ZONE 'UTC')::date, account.is_demo, log.action, count(*)
FROM core.audit_logs log
JOIN core.users account ON account.id = log.actor_id
WHERE log.occurred_at >= from_at AND log.occurred_at < to_at AND log.actor_roles <> ''
GROUP BY 1, 2, 3
$$;
