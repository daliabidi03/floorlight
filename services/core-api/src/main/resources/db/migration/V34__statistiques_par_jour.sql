-- Statistiques globales de la plateforme (ADM-11, ADR-019).
-- Une seule définition par mesure, une fonction sur une période quelconque :
--   - les jours clos sont gardés dans des vues matérialisées, rafraîchies au démarrage et chaque nuit ;
--   - ce qui suit le dernier rafraîchissement est calculé à la demande, par la même fonction.
-- La limite entre les deux est gardée dans statistics_refreshes, écrite dans la même transaction que
-- le rafraîchissement : ni trou ni double compte, même si le rafraîchissement d'une nuit échoue.
-- Les jours sont comptés en UTC (CLAUDE.md §3). Clients de démonstration à part (users.is_demo).

-- 1. Clients actifs : au moins une action inscrite au journal d'audit ce jour-là
CREATE FUNCTION core.client_activity_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, active_clients BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (log.occurred_at AT TIME ZONE 'UTC')::date, account.is_demo, count(DISTINCT log.actor_id)
FROM core.audit_logs log
JOIN core.users account ON account.id = log.actor_id AND account.account_type = 'CLIENT'
WHERE log.occurred_at >= from_at AND log.occurred_at < to_at
GROUP BY 1, 2
$$;

-- 2. Ordres passés chaque jour, selon leur état au moment du calcul
CREATE FUNCTION core.order_activity_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, placed BIGINT, filled BIGINT, partially_filled BIGINT,
                   pending BIGINT, cancelled BIGINT, rejected BIGINT, expired BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (placed_order.created_at AT TIME ZONE 'UTC')::date,
       account.is_demo,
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
GROUP BY 1, 2
$$;

-- 3. Exécutions et montants échangés, par instrument et devise de cotation
CREATE FUNCTION core.trading_volume_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, symbol TEXT, currency TEXT, executions BIGINT, notional NUMERIC)
    LANGUAGE sql STABLE AS
$$
SELECT (execution.executed_at AT TIME ZONE 'UTC')::date,
       account.is_demo,
       execution.symbol,
       execution.currency,
       count(*),
       sum(execution.notional)
FROM core.executions execution
JOIN core.portfolios portfolio ON portfolio.id = execution.portfolio_id
JOIN core.users account ON account.id = portfolio.owner_id
WHERE execution.executed_at >= from_at AND execution.executed_at < to_at
GROUP BY 1, 2, 3, 4
$$;

-- 4. Alertes de risque ouvertes chaque jour, par sorte de limite
CREATE FUNCTION core.risk_alerts_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, kind TEXT, opened BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (alert.opened_at AT TIME ZONE 'UTC')::date, account.is_demo, alert.kind, count(*)
FROM core.risk_alerts alert
JOIN core.users account ON account.id = alert.owner_id
WHERE alert.opened_at >= from_at AND alert.opened_at < to_at
GROUP BY 1, 2, 3
$$;

-- 5. Actions inscrites au journal, par sorte : l'usage des modules (core-api les range par module)
CREATE FUNCTION core.audited_actions_by_day(from_at TIMESTAMPTZ, to_at TIMESTAMPTZ)
    RETURNS TABLE (day DATE, is_demo BOOLEAN, action TEXT, actions BIGINT)
    LANGUAGE sql STABLE AS
$$
SELECT (log.occurred_at AT TIME ZONE 'UTC')::date, account.is_demo, log.action, count(*)
FROM core.audit_logs log
JOIN core.users account ON account.id = log.actor_id
WHERE log.occurred_at >= from_at AND log.occurred_at < to_at
GROUP BY 1, 2, 3
$$;

-- 6. Les jours clos, jusqu'au début du jour UTC du rafraîchissement
CREATE MATERIALIZED VIEW core.daily_client_activity AS
SELECT * FROM core.client_activity_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_client_activity_key ON core.daily_client_activity (day, is_demo);

CREATE MATERIALIZED VIEW core.daily_order_activity AS
SELECT * FROM core.order_activity_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_order_activity_key ON core.daily_order_activity (day, is_demo);

CREATE MATERIALIZED VIEW core.daily_trading_volume AS
SELECT * FROM core.trading_volume_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_trading_volume_key ON core.daily_trading_volume (day, is_demo, symbol, currency);

CREATE MATERIALIZED VIEW core.daily_risk_alerts AS
SELECT * FROM core.risk_alerts_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_risk_alerts_key ON core.daily_risk_alerts (day, is_demo, kind);

CREATE MATERIALIZED VIEW core.daily_audited_actions AS
SELECT * FROM core.audited_actions_by_day('-infinity', date_trunc('day', now(), 'UTC'));
CREATE UNIQUE INDEX daily_audited_actions_key ON core.daily_audited_actions (day, is_demo, action);

-- 7. Jusqu'où vont les vues : la suite est calculée à la demande
CREATE TABLE core.statistics_refreshes
(
    id           SMALLINT PRIMARY KEY CHECK (id = 1),
    closed_until TIMESTAMPTZ NOT NULL,
    refreshed_at TIMESTAMPTZ NOT NULL
);
INSERT INTO core.statistics_refreshes (id, closed_until, refreshed_at)
VALUES (1, date_trunc('day', now(), 'UTC'), now());

-- 8. Index de la partie calculée à la demande (depuis le dernier rafraîchissement)
CREATE INDEX orders_created_idx ON core.orders (created_at);
CREATE INDEX executions_executed_at_idx ON core.executions (executed_at);

COMMENT ON TABLE core.statistics_refreshes IS
    'Limite des vues matérialisées de statistiques : jours clos avant closed_until (ADM-11, ADR-019)';
