-- Stratégies en direct (EXT-16, ADR-040 D6) : un ordre automatique est un ordre comme un autre,
-- avec sa propre origine.
ALTER TABLE orders DROP CONSTRAINT orders_source_check;
ALTER TABLE orders ADD CONSTRAINT orders_source_check
    CHECK (source IN ('MANUAL', 'STOP_LOSS', 'TAKE_PROFIT', 'TRAILING_STOP', 'STRATEGY'));

CREATE TABLE live_strategies (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES users (id),
    portfolio_id UUID NOT NULL REFERENCES portfolios (id),
    symbol TEXT NOT NULL,
    name TEXT NOT NULL,
    rules TEXT NOT NULL,
    allocated_capital NUMERIC(24, 10) NOT NULL CHECK (allocated_capital > 0),
    currency TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('RUNNING', 'STOPPED')),
    started_at TIMESTAMPTZ NOT NULL,
    stopped_at TIMESTAMPTZ
);

-- Deux stratégies sur le même instrument se disputeraient la même position
CREATE UNIQUE INDEX live_strategies_one_running_idx
    ON live_strategies (portfolio_id, symbol) WHERE status = 'RUNNING';
CREATE INDEX live_strategies_owner_idx ON live_strategies (owner_id, started_at DESC);

-- Une décision par clôture, en ajout seul : elle explique chaque ordre automatique
CREATE TABLE live_strategy_decisions (
    id UUID PRIMARY KEY,
    strategy_id UUID NOT NULL REFERENCES live_strategies (id),
    close_day DATE NOT NULL,
    close_price NUMERIC(24, 10) NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('BUY', 'SELL', 'HOLD')),
    reason TEXT NOT NULL,
    order_id UUID,
    refusal TEXT,
    decided_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT live_strategy_decisions_one_per_close UNIQUE (strategy_id, close_day)
);
