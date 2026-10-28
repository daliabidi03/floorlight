-- Effet de chaque exécution sur le risque du portefeuille : indicateurs juste avant et juste après
-- (RSK-04 ; ADR-012 D16), tranche C6c. Une ligne par exécution, en ajout seul.

CREATE TABLE risk_snapshots
(
    id                     UUID PRIMARY KEY,
    portfolio_id           UUID           NOT NULL REFERENCES portfolios (id),
    owner_id               UUID           NOT NULL REFERENCES users (id),
    execution_id           UUID           NOT NULL UNIQUE,
    symbol                 TEXT           NOT NULL,
    side                   TEXT           NOT NULL CHECK (side IN ('BUY', 'SELL')),
    quantity               NUMERIC(24, 8) NOT NULL CHECK (quantity > 0),
    executed_at            TIMESTAMPTZ    NOT NULL,
    measured_at            TIMESTAMPTZ    NOT NULL,
    -- Valeur totale et parts : calculées sur place, toujours présentes
    value_before           NUMERIC(24, 8) NOT NULL,
    value_after            NUMERIC(24, 8) NOT NULL,
    exposure_before        NUMERIC(10, 6) NOT NULL,
    exposure_after         NUMERIC(10, 6) NOT NULL,
    weight_before          NUMERIC(10, 6) NOT NULL,
    weight_after           NUMERIC(10, 6) NOT NULL,
    -- Statistiques de market-engine : vides si l'historique est trop court ou le service absent
    var_ratio_before       NUMERIC(10, 6),
    var_ratio_after        NUMERIC(10, 6),
    var_amount_before      NUMERIC(24, 8),
    var_amount_after       NUMERIC(24, 8),
    volatility_before      NUMERIC(10, 6),
    volatility_after       NUMERIC(10, 6),
    diversification_before INTEGER CHECK (diversification_before BETWEEN 0 AND 100),
    diversification_after  INTEGER CHECK (diversification_after BETWEEN 0 AND 100)
);

CREATE INDEX risk_snapshots_portfolio_idx ON risk_snapshots (portfolio_id, executed_at DESC);

CREATE TRIGGER risk_snapshots_append_only
    BEFORE UPDATE OR DELETE
    ON risk_snapshots
    FOR EACH ROW
EXECUTE FUNCTION reject_append_only_change();
