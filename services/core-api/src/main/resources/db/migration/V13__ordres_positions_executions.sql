-- Ordres, exécutions et positions (TRD-01 à TRD-03, SEC-04 ; ADR-002 D6, ADR-012), tranche C2.
--
-- Une exécution écrit, dans la même transaction et sous verrou du portefeuille : la ligne de
-- l'exécution, la position, les liquidités et le journal (avec la conversion de devises tracée).

-- Positions (module portfolio) : quantité signée, prête pour la vente à découvert (ADR-012 D1)
CREATE TABLE positions
(
    id                 UUID PRIMARY KEY,
    portfolio_id       UUID           NOT NULL REFERENCES portfolios (id),
    symbol             TEXT           NOT NULL,
    asset_class        TEXT           NOT NULL CHECK (asset_class IN ('EQUITY', 'BOND', 'COMMODITY', 'FOREX')),
    -- Devise de cotation de l'instrument (celle des prix)
    currency           TEXT           NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    reference_currency TEXT           NOT NULL
        CHECK (reference_currency IN ('USD', 'EUR', 'GBP', 'JPY', 'CHF', 'TND')),
    quantity           NUMERIC(24, 8) NOT NULL,
    average_price      NUMERIC(24, 10) NOT NULL CHECK (average_price > 0),
    -- En devise de référence, frais compris : coût de la quantité encore ouverte
    cost_basis         NUMERIC(24, 8) NOT NULL,
    realized_pnl       NUMERIC(24, 8) NOT NULL,
    closed_quantity    NUMERIC(24, 8) NOT NULL CHECK (closed_quantity >= 0),
    average_exit_price NUMERIC(24, 10),
    opened_at          TIMESTAMPTZ    NOT NULL,
    closed_at          TIMESTAMPTZ,
    close_reason       TEXT CHECK (close_reason IN ('TRADED', 'RESET')),
    updated_at         TIMESTAMPTZ    NOT NULL,
    CHECK ((closed_at IS NULL) = (close_reason IS NULL))
);

-- Une seule position ouverte par instrument et par portefeuille
CREATE UNIQUE INDEX positions_open_idx ON positions (portfolio_id, symbol) WHERE closed_at IS NULL;
CREATE INDEX positions_portfolio_idx ON positions (portfolio_id, opened_at);

-- Ordres (module trading)
CREATE TABLE orders
(
    id                 UUID PRIMARY KEY,
    portfolio_id       UUID           NOT NULL REFERENCES portfolios (id),
    owner_id           UUID           NOT NULL REFERENCES users (id),
    -- Clé d'idempotence (SEC-04) : un même envoi répété ne crée qu'un ordre
    idempotency_key    UUID           NOT NULL,
    symbol             TEXT           NOT NULL,
    side               TEXT           NOT NULL CHECK (side IN ('BUY', 'SELL')),
    order_type         TEXT           NOT NULL CHECK (order_type IN ('MARKET', 'LIMIT', 'STOP', 'STOP_LIMIT')),
    quantity           NUMERIC(24, 8) NOT NULL CHECK (quantity > 0),
    filled_quantity    NUMERIC(24, 8) NOT NULL CHECK (filled_quantity >= 0 AND filled_quantity <= quantity),
    average_fill_price NUMERIC(24, 10),
    limit_price        NUMERIC(24, 10) CHECK (limit_price > 0),
    stop_price         NUMERIC(24, 10) CHECK (stop_price > 0),
    is_stop_triggered  BOOLEAN        NOT NULL,
    time_in_force      TEXT           NOT NULL CHECK (time_in_force IN ('DAY', 'GTC')),
    status             TEXT           NOT NULL
        CHECK (status IN ('PENDING', 'PARTIALLY_FILLED', 'FILLED', 'CANCELLED', 'REJECTED', 'EXPIRED')),
    -- Pourquoi l'ordre attend, ou pourquoi il a été refusé, annulé ou a expiré (code stable)
    status_reason      TEXT,
    status_detail      TEXT,
    source             TEXT           NOT NULL
        CHECK (source IN ('MANUAL', 'STOP_LOSS', 'TAKE_PROFIT', 'TRAILING_STOP')),
    -- Ordre « jour » : clôture de la séance de sa place (ADR-012 D4)
    expires_at         TIMESTAMPTZ,
    created_at         TIMESTAMPTZ    NOT NULL,
    updated_at         TIMESTAMPTZ    NOT NULL,
    version            BIGINT         NOT NULL,
    UNIQUE (owner_id, idempotency_key),
    CHECK ((order_type IN ('LIMIT', 'STOP_LIMIT')) = (limit_price IS NOT NULL)),
    CHECK ((order_type IN ('STOP', 'STOP_LIMIT')) = (stop_price IS NOT NULL)),
    CHECK ((time_in_force = 'DAY') = (expires_at IS NOT NULL))
);

CREATE INDEX orders_portfolio_idx ON orders (portfolio_id, created_at DESC);
-- Ordres à évaluer à chaque prix reçu
CREATE INDEX orders_active_idx ON orders (symbol) WHERE status IN ('PENDING', 'PARTIALLY_FILLED');

-- Exécutions (module trading), en ajout seul
CREATE TABLE executions
(
    id                   UUID PRIMARY KEY,
    order_id             UUID           NOT NULL REFERENCES orders (id),
    portfolio_id         UUID           NOT NULL REFERENCES portfolios (id),
    symbol               TEXT           NOT NULL,
    side                 TEXT           NOT NULL CHECK (side IN ('BUY', 'SELL')),
    quantity             NUMERIC(24, 8) NOT NULL CHECK (quantity > 0),
    price                NUMERIC(24, 10) NOT NULL CHECK (price > 0),
    -- Devise de cotation : celle du prix, du montant et des frais ci-dessous
    currency             TEXT           NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    notional             NUMERIC(24, 8) NOT NULL CHECK (notional > 0),
    commission           NUMERIC(24, 8) NOT NULL CHECK (commission >= 0),
    spread_cost          NUMERIC(24, 8) NOT NULL CHECK (spread_cost >= 0),
    impact_cost          NUMERIC(24, 8) NOT NULL CHECK (impact_cost >= 0),
    -- Dernier prix donné au modèle d'exécution
    reference_price      NUMERIC(24, 10) NOT NULL CHECK (reference_price > 0),
    model_version        TEXT           NOT NULL,
    parameters_version   INTEGER        NOT NULL,
    executed_at          TIMESTAMPTZ    NOT NULL
);

CREATE INDEX executions_order_idx ON executions (order_id, executed_at);
CREATE INDEX executions_portfolio_idx ON executions (portfolio_id, executed_at DESC);

CREATE TRIGGER executions_append_only
    BEFORE UPDATE OR DELETE
    ON executions
    FOR EACH ROW
EXECUTE FUNCTION reject_append_only_change();

CREATE TRIGGER executions_no_truncate
    BEFORE TRUNCATE
    ON executions
    FOR EACH STATEMENT
EXECUTE FUNCTION reject_append_only_change();

-- Journal des mouvements : l'exécution et la conversion de devises de chaque achat ou vente
-- (TRD-04 : conversions tracées ; ADR-012 D2)
ALTER TABLE portfolio_transactions
    -- Exécution du module trading (référence sans clé étrangère : le journal du portefeuille est
    -- écrit avant la ligne de l'exécution, dans la même transaction)
    ADD COLUMN execution_id         UUID,
    -- Montant dans la devise de cotation, avant conversion
    ADD COLUMN instrument_amount    NUMERIC(24, 8),
    -- 1 unité de la devise de cotation = exchange_rate unités de la devise du portefeuille
    ADD COLUMN exchange_rate        NUMERIC(24, 10) CHECK (exchange_rate > 0),
    -- Paires du catalogue utilisées (« EURUSD », « EURUSD USDTND ») ; vide pour une même devise
    ADD COLUMN exchange_pairs       TEXT,
    ADD COLUMN exchange_rate_source TEXT CHECK (exchange_rate_source IN ('SIMULATED', 'HISTORICAL_REPLAY', 'REAL_DELAYED')),
    ADD COLUMN exchange_rate_at     TIMESTAMPTZ;

COMMENT ON TABLE executions IS 'Exécutions des ordres, en ajout seul (TRD-02, SEC-04)';
