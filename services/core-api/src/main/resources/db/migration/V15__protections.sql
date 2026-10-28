-- Protections des positions (RSK-03, TRD-03 ; ADR-012 D12), tranche C4 : stop-loss, take-profit et
-- stop suiveur, déclenchés automatiquement par un ordre de vente au marché de toute la position.

CREATE TABLE protections
(
    id                UUID PRIMARY KEY,
    portfolio_id      UUID           NOT NULL REFERENCES portfolios (id),
    owner_id          UUID           NOT NULL REFERENCES users (id),
    symbol            TEXT           NOT NULL,
    -- Seuils, dans la devise de cotation de l'instrument (position acheteuse, ADR-012 D1)
    stop_loss_price   NUMERIC(24, 10) CHECK (stop_loss_price > 0),
    take_profit_price NUMERIC(24, 10) CHECK (take_profit_price > 0),
    trailing_percent  NUMERIC(6, 4) CHECK (trailing_percent >= 0.001 AND trailing_percent <= 0.5),
    trailing_peak     NUMERIC(24, 10) CHECK (trailing_peak > 0),
    status            TEXT           NOT NULL
        CHECK (status IN ('WAITING_FOR_POSITION', 'ACTIVE', 'TRIGGERED', 'CANCELLED')),
    opening_order_id  UUID REFERENCES orders (id),
    triggered_by      TEXT CHECK (triggered_by IN ('STOP_LOSS', 'TAKE_PROFIT', 'TRAILING_STOP')),
    trigger_price     NUMERIC(24, 10),
    closing_order_id  UUID REFERENCES orders (id),
    status_detail     TEXT,
    created_at        TIMESTAMPTZ    NOT NULL,
    updated_at        TIMESTAMPTZ    NOT NULL,
    version           BIGINT         NOT NULL,
    CHECK (stop_loss_price IS NOT NULL OR take_profit_price IS NOT NULL OR trailing_percent IS NOT NULL),
    CHECK (stop_loss_price IS NULL OR take_profit_price IS NULL OR stop_loss_price < take_profit_price)
);

-- Une seule protection vivante par instrument et par portefeuille
CREATE UNIQUE INDEX protections_live_idx ON protections (portfolio_id, symbol)
    WHERE status IN ('WAITING_FOR_POSITION', 'ACTIVE');
CREATE INDEX protections_active_symbol_idx ON protections (symbol) WHERE status = 'ACTIVE';
