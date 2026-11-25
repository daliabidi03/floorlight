-- Comptes des parcours automatiques (EXT-240, ADR-107 D14, AUD-28) : marqués, et retirés de la
-- population « Clients réels » des statistiques. Un compte inscrit avec une adresse d'un domaine
-- réservé aux essais (RFC 6761 : .test, .example, .invalid) l'est dès son inscription (UserAccount).
ALTER TABLE users ADD COLUMN is_test_account boolean NOT NULL DEFAULT false;
ALTER TABLE users ADD CONSTRAINT users_test_is_not_demo CHECK (NOT (is_demo AND is_test_account));

-- Les comptes existants : l'adresse est chiffrée, la base ne peut pas la lire. Sont marqués :
-- 1. les clients nommés « Parcours … » (nom donné par les parcours, apps/web/e2e) ;
-- 2. les clients supprimés sans aucune trace de suppression au journal d'audit : seul le
--    nettoyage des parcours (infra/scripts/clean_test_data.sql) anonymise un compte sans l'écrire
--    au journal, et il ne touche que des comptes de parcours. Un compte supprimé par son titulaire
--    (ACCOUNT_DELETED) ou par un administrateur (USER_DELETED_BY_ADMIN) reste compté.
UPDATE users SET is_test_account = true
WHERE account_type = 'CLIENT' AND NOT is_demo
  AND (display_name LIKE 'Parcours %'
       OR (status = 'DELETED' AND NOT EXISTS (
           SELECT 1 FROM audit_logs log
           WHERE log.action IN ('ACCOUNT_DELETED', 'USER_DELETED_BY_ADMIN')
             AND (log.target_id = users.id::text OR log.actor_id = users.id))));

-- Les statistiques par jour (V34, V35) gardent les comptes de parcours à part, comme ceux de
-- démonstration : mêmes définitions, une colonne de plus. Les vues des jours clos sont recalculées
-- ici, jusqu'au début du jour UTC, et leur limite remise à ce jour (ni trou ni double compte).
DROP MATERIALIZED VIEW core.daily_client_activity;
DROP MATERIALIZED VIEW core.daily_order_activity;
DROP MATERIALIZED VIEW core.daily_trading_volume;
DROP MATERIALIZED VIEW core.daily_risk_alerts;
DROP MATERIALIZED VIEW core.daily_audited_actions;
DROP FUNCTION core.client_activity_by_day(TIMESTAMPTZ, TIMESTAMPTZ);
DROP FUNCTION core.order_activity_by_day(TIMESTAMPTZ, TIMESTAMPTZ);
DROP FUNCTION core.trading_volume_by_day(TIMESTAMPTZ, TIMESTAMPTZ);
DROP FUNCTION core.risk_alerts_by_day(TIMESTAMPTZ, TIMESTAMPTZ);
DROP FUNCTION core.audited_actions_by_day(TIMESTAMPTZ, TIMESTAMPTZ);

CREATE FUNCTION core.client_activity_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, is_test_account BOOLEAN, active_clients BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (log.occurred_at AT TIME ZONE 'UTC')::date, account.is_demo, account.is_test_account,
       count(DISTINCT log.actor_id)
FROM core.audit_logs log
JOIN core.users account ON account.id = log.actor_id AND account.account_type = 'CLIENT'
WHERE log.occurred_at >= from_at AND log.occurred_at < to_at AND log.actor_roles <> ''
GROUP BY 1, 2, 3
$$;

CREATE FUNCTION core.order_activity_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, is_test_account BOOLEAN, placed BIGINT, filled BIGINT,
                   partially_filled BIGINT, pending BIGINT, cancelled BIGINT, rejected BIGINT, expired BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (placed_order.created_at AT TIME ZONE 'UTC')::date,
       account.is_demo,
       account.is_test_account,
       count(*),
       count(*) FILTER (WHERE placed_order.status = 'FILLED'),
       count(*) FILTER (WHERE placed_order.status = 'PARTIALLY_FILLED'),
       count(*) FILTER (WHERE placed_order.status = 'PENDING'),
       count(*) FILTER (WHERE placed_order.status = 'CANCELLED'),
       count(*) FILTER (WHERE placed_order.status = 'REJECTED'),
       count(*) FILTER (WHERE placed_order.status = 'EXPIRED')
FROM core.orders placed_order
JOIN core.users account ON account.id = placed_order.owner_id
WHERE placed_order.created_at >= from_at AND placed_order.created_at < to_at
GROUP BY 1, 2, 3
$$;

CREATE FUNCTION core.trading_volume_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, is_test_account BOOLEAN, symbol TEXT, currency TEXT,
                   executions BIGINT, notional NUMERIC)
    LANGUAGE sql STABLE AS
$$
SELECT (execution.executed_at AT TIME ZONE 'UTC')::date,
       account.is_demo,
       account.is_test_account,
       execution.symbol,
       execution.currency,
       count(*),
       sum(execution.notional)
FROM core.executions execution
JOIN core.portfolios portfolio ON portfolio.id = execution.portfolio_id
JOIN core.users account ON account.id = portfolio.owner_id
WHERE execution.executed_at >= from_at AND execution.executed_at < to_at
GROUP BY 1, 2, 3, 4, 5
$$;

CREATE FUNCTION core.risk_alerts_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, is_test_account BOOLEAN, kind TEXT, opened BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (alert.opened_at AT TIME ZONE 'UTC')::date, account.is_demo, account.is_test_account, alert.kind,
       count(*)
FROM core.risk_alerts alert
JOIN core.users account ON account.id = alert.owner_id
WHERE alert.opened_at >= from_at AND alert.opened_at < to_at
GROUP BY 1, 2, 3, 4
$$;

CREATE FUNCTION core.audited_actions_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, is_test_account BOOLEAN, action TEXT, actions BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (log.occurred_at AT TIME ZONE 'UTC')::date, account.is_demo, account.is_test_account, log.action,
       count(*)
FROM core.audit_logs log
JOIN core.users account ON account.id = log.actor_id
WHERE log.occurred_at >= from_at AND log.occurred_at < to_at AND log.actor_roles <> ''
GROUP BY 1, 2, 3, 4
$$;

CREATE MATERIALIZED VIEW core.daily_client_activity AS
SELECT * FROM core.client_activity_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_client_activity_key ON core.daily_client_activity (day, is_demo, is_test_account);

CREATE MATERIALIZED VIEW core.daily_order_activity AS
SELECT * FROM core.order_activity_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_order_activity_key ON core.daily_order_activity (day, is_demo, is_test_account);

CREATE MATERIALIZED VIEW core.daily_trading_volume AS
SELECT * FROM core.trading_volume_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_trading_volume_key
    ON core.daily_trading_volume (day, is_demo, is_test_account, symbol, currency);

CREATE MATERIALIZED VIEW core.daily_risk_alerts AS
SELECT * FROM core.risk_alerts_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_risk_alerts_key ON core.daily_risk_alerts (day, is_demo, is_test_account, kind);

CREATE MATERIALIZED VIEW core.daily_audited_actions AS
SELECT * FROM core.audited_actions_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_audited_actions_key
    ON core.daily_audited_actions (day, is_demo, is_test_account, action);

UPDATE core.statistics_refreshes SET closed_until = date_trunc('day', now(), 'UTC'), refreshed_at = now()
WHERE id = 1;
