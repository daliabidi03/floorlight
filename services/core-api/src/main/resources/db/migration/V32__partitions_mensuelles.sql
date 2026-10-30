-- Partitionnement mensuel des exécutions et du journal d'audit (ADR-018 D2).
-- Chaque table reçoit :
--   - une partition par mois à partir de janvier 2026, créées trois mois à l'avance (core-api
--     appelle extend_monthly_partitions au démarrage puis chaque jour) ;
--   - une partition d'archive pour tout ce qui précède 2026 ;
--   - une partition par défaut, qui ne doit jamais rien recevoir (surveillée, ADR-018 D4).
-- Les lignes existantes sont recopiées telles quelles (identifiants, horodatages et hash compris) :
-- la chaîne du journal d'audit reste vérifiable. Les mois sont comptés en UTC (CLAUDE.md §3).

-- 1. Les partitions mensuelles manquantes d'une table, du mois de first_month au mois de through.
CREATE FUNCTION core.create_monthly_partitions(parent regclass, first_month date, through date,
                                               is_append_only boolean)
    RETURNS integer
    LANGUAGE plpgsql AS
$$
DECLARE
    parent_name text := (SELECT relname FROM pg_class WHERE oid = parent);
    month       date := date_trunc('month', first_month)::date;
    partition   text;
    created     integer := 0;
BEGIN
    WHILE month <= through LOOP
        partition := format('%s_%s', parent_name, to_char(month, 'YYYY_MM'));
        IF to_regclass(format('core.%I', partition)) IS NULL THEN
            BEGIN
                EXECUTE format('CREATE TABLE core.%I PARTITION OF %s FOR VALUES FROM (%L) TO (%L)',
                               partition, parent,
                               to_char(month, 'YYYY-MM-DD') || ' 00:00:00+00',
                               to_char(month + interval '1 month', 'YYYY-MM-DD') || ' 00:00:00+00');
                -- Les déclencheurs par ligne passent aux partitions, pas celui de TRUNCATE
                IF is_append_only THEN
                    EXECUTE format('CREATE TRIGGER %I BEFORE TRUNCATE ON core.%I '
                                       || 'FOR EACH STATEMENT EXECUTE FUNCTION core.reject_append_only_change()',
                                   partition || '_no_truncate', partition);
                END IF;
                created := created + 1;
            EXCEPTION
                WHEN check_violation THEN
                    -- Des lignes de ce mois sont déjà dans la partition par défaut. L'ajout seul interdit
                    -- de les déplacer : le mois reste dans la partition par défaut, et la supervision le
                    -- signale (ADR-018 D4).
                    RAISE WARNING 'Partition % non créée : des lignes de ce mois sont dans la partition par défaut',
                        partition;
            END;
        END IF;
        month := (month + interval '1 month')::date;
    END LOOP;
    RETURN created;
END;
$$;

-- 2. Toutes les tables partitionnées de core-api, jusqu'au mois de through.
CREATE FUNCTION core.extend_monthly_partitions(through date)
    RETURNS integer
    LANGUAGE sql AS
$$
SELECT core.create_monthly_partitions('core.executions', DATE '2026-01-01', through, true)
           + core.create_monthly_partitions('core.audit_logs', DATE '2026-01-01', through, true);
$$;

-- 3. L'unicité d'une colonne hors de la clé de partitionnement, vérifiée à l'insertion.
-- PostgreSQL n'accepte une contrainte d'unicité sur une table partitionnée que si elle contient la
-- clé de partitionnement : ces deux déclencheurs gardent l'unicité de l'identifiant d'exécution et
-- du hash du journal, dans toutes les partitions (index sur chacune).
CREATE FUNCTION core.reject_duplicate_execution_id() RETURNS TRIGGER
    LANGUAGE plpgsql AS
$$
BEGIN
    IF EXISTS (SELECT 1 FROM core.executions WHERE id = NEW.id) THEN
        RAISE EXCEPTION 'L''exécution % existe déjà', NEW.id USING ERRCODE = 'unique_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE FUNCTION core.reject_duplicate_audit_hash() RETURNS TRIGGER
    LANGUAGE plpgsql AS
$$
BEGIN
    -- Les ajouts au journal passent un par un (verrou consultatif de la chaîne) : pas de course
    IF EXISTS (SELECT 1 FROM core.audit_logs WHERE hash = NEW.hash) THEN
        RAISE EXCEPTION 'Le journal d''audit contient déjà le hash %', NEW.hash USING ERRCODE = 'unique_violation';
    END IF;
    RETURN NEW;
END;
$$;

-- 4. Exécutions : l'ancienne table cède son nom et ses index à la table partitionnée
ALTER TABLE core.executions RENAME TO executions_before_partitioning;
ALTER TABLE core.executions_before_partitioning RENAME CONSTRAINT executions_pkey TO executions_before_partitioning_pkey;
ALTER INDEX core.executions_order_idx RENAME TO executions_before_partitioning_order_idx;
ALTER INDEX core.executions_portfolio_idx RENAME TO executions_before_partitioning_portfolio_idx;

CREATE TABLE core.executions
(
    id                 UUID            NOT NULL,
    order_id           UUID            NOT NULL REFERENCES core.orders (id),
    portfolio_id       UUID            NOT NULL REFERENCES core.portfolios (id),
    symbol             TEXT            NOT NULL,
    side               TEXT            NOT NULL CHECK (side IN ('BUY', 'SELL')),
    quantity           NUMERIC(24, 8)  NOT NULL CHECK (quantity > 0),
    price              NUMERIC(24, 10) NOT NULL CHECK (price > 0),
    -- Devise de cotation : celle du prix, du montant et des frais ci-dessous
    currency           TEXT            NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    notional           NUMERIC(24, 8)  NOT NULL CHECK (notional > 0),
    commission         NUMERIC(24, 8)  NOT NULL CHECK (commission >= 0),
    spread_cost        NUMERIC(24, 8)  NOT NULL CHECK (spread_cost >= 0),
    impact_cost        NUMERIC(24, 8)  NOT NULL CHECK (impact_cost >= 0),
    -- Dernier prix donné au modèle d'exécution
    reference_price    NUMERIC(24, 10) NOT NULL CHECK (reference_price > 0),
    model_version      TEXT            NOT NULL,
    parameters_version INTEGER         NOT NULL,
    executed_at        TIMESTAMPTZ     NOT NULL,
    PRIMARY KEY (id, executed_at)
) PARTITION BY RANGE (executed_at);

CREATE TABLE core.executions_before_2026 PARTITION OF core.executions
    FOR VALUES FROM (MINVALUE) TO ('2026-01-01 00:00:00+00');
CREATE TABLE core.executions_default PARTITION OF core.executions DEFAULT;

CREATE INDEX executions_order_idx ON core.executions (order_id, executed_at);
CREATE INDEX executions_portfolio_idx ON core.executions (portfolio_id, executed_at DESC);

CREATE TRIGGER executions_append_only
    BEFORE UPDATE OR DELETE
    ON core.executions
    FOR EACH ROW
EXECUTE FUNCTION core.reject_append_only_change();

CREATE TRIGGER executions_no_truncate
    BEFORE TRUNCATE
    ON core.executions
    FOR EACH STATEMENT
EXECUTE FUNCTION core.reject_append_only_change();

CREATE TRIGGER executions_unique_id
    BEFORE INSERT
    ON core.executions
    FOR EACH ROW
EXECUTE FUNCTION core.reject_duplicate_execution_id();

-- 5. Journal d'audit, de même ; sa séquence garde la numérotation de la chaîne
ALTER TABLE core.audit_logs RENAME TO audit_logs_before_partitioning;
ALTER TABLE core.audit_logs_before_partitioning RENAME CONSTRAINT audit_logs_pkey TO audit_logs_before_partitioning_pkey;
ALTER TABLE core.audit_logs_before_partitioning RENAME CONSTRAINT audit_logs_hash_key TO audit_logs_before_partitioning_hash_key;
ALTER INDEX core.audit_logs_occurred_at_idx RENAME TO audit_logs_before_partitioning_occurred_at_idx;
ALTER INDEX core.audit_logs_actor_idx RENAME TO audit_logs_before_partitioning_actor_idx;
ALTER INDEX core.audit_logs_action_idx RENAME TO audit_logs_before_partitioning_action_idx;
ALTER SEQUENCE core.audit_logs_id_seq RENAME TO audit_logs_before_partitioning_id_seq;

CREATE TABLE core.audit_logs
(
    -- Séquentiel : l'ordre de la chaîne compte (docs/modele-de-donnees.md §1)
    id             BIGINT GENERATED ALWAYS AS IDENTITY,
    occurred_at    TIMESTAMPTZ NOT NULL,
    -- UUID seul, sans clé étrangère : le journal survit à la suppression des données personnelles
    actor_id       UUID,
    actor_roles    TEXT        NOT NULL,
    action         TEXT        NOT NULL,
    target_type    TEXT,
    target_id      TEXT,
    -- Détails sans aucune donnée personnelle, valeurs texte uniquement
    details        JSONB       NOT NULL,
    correlation_id TEXT,
    previous_hash  TEXT        NOT NULL CHECK (previous_hash ~ '^[0-9a-f]{64}$'),
    hash           TEXT        NOT NULL CHECK (hash ~ '^[0-9a-f]{64}$'),
    PRIMARY KEY (id, occurred_at)
) PARTITION BY RANGE (occurred_at);

CREATE TABLE core.audit_logs_before_2026 PARTITION OF core.audit_logs
    FOR VALUES FROM (MINVALUE) TO ('2026-01-01 00:00:00+00');
CREATE TABLE core.audit_logs_default PARTITION OF core.audit_logs DEFAULT;

CREATE INDEX audit_logs_occurred_at_idx ON core.audit_logs (occurred_at);
CREATE INDEX audit_logs_actor_idx ON core.audit_logs (actor_id);
CREATE INDEX audit_logs_action_idx ON core.audit_logs (action);
CREATE INDEX audit_logs_hash_idx ON core.audit_logs (hash);

CREATE TRIGGER audit_logs_append_only
    BEFORE UPDATE OR DELETE
    ON core.audit_logs
    FOR EACH ROW
EXECUTE FUNCTION core.reject_append_only_change();

CREATE TRIGGER audit_logs_no_truncate
    BEFORE TRUNCATE
    ON core.audit_logs
    FOR EACH STATEMENT
EXECUTE FUNCTION core.reject_append_only_change();

CREATE TRIGGER audit_logs_unique_hash
    BEFORE INSERT
    ON core.audit_logs
    FOR EACH ROW
EXECUTE FUNCTION core.reject_duplicate_audit_hash();

-- 6. Les mois de janvier 2026 à trois mois d'ici, puis la recopie, dans l'ordre de la chaîne
SELECT core.extend_monthly_partitions((current_date + interval '3 months')::date);

INSERT INTO core.executions (id, order_id, portfolio_id, symbol, side, quantity, price, currency, notional,
                             commission, spread_cost, impact_cost, reference_price, model_version,
                             parameters_version, executed_at)
SELECT id, order_id, portfolio_id, symbol, side, quantity, price, currency, notional,
       commission, spread_cost, impact_cost, reference_price, model_version,
       parameters_version, executed_at
FROM core.executions_before_partitioning;

INSERT INTO core.audit_logs (id, occurred_at, actor_id, actor_roles, action, target_type, target_id, details,
                             correlation_id, previous_hash, hash)
    OVERRIDING SYSTEM VALUE
SELECT id, occurred_at, actor_id, actor_roles, action, target_type, target_id, details,
       correlation_id, previous_hash, hash
FROM core.audit_logs_before_partitioning
ORDER BY id;

SELECT setval(pg_get_serial_sequence('core.audit_logs', 'id'),
              (SELECT coalesce(max(id), 0) + 1 FROM core.audit_logs), false);

-- Toutes leurs lignes sont désormais dans les tables partitionnées : les anciennes sont retirées
DROP TABLE core.executions_before_partitioning;
DROP TABLE core.audit_logs_before_partitioning;

COMMENT ON TABLE core.executions IS 'Exécutions des ordres, en ajout seul (TRD-02, SEC-04), partitionnées par mois (ADR-018)';
COMMENT ON TABLE core.audit_logs IS 'Journal d''audit chaîné, en ajout seul (SEC-07), partitionné par mois (ADR-018)';
