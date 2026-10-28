-- Limites de risque d'un portefeuille (RSK-01, RSK-03 ; ADR-012 D14), tranche C6a. Sans règle
-- générale enregistrée pour un type, la limite de la plateforme s'applique (DefaultRiskLimits).

CREATE TABLE risk_limits
(
    id           UUID PRIMARY KEY,
    portfolio_id UUID          NOT NULL REFERENCES portfolios (id),
    kind         TEXT          NOT NULL
        CHECK (kind IN ('MAX_POSITION_WEIGHT', 'MAX_ASSET_CLASS_WEIGHT', 'MAX_CURRENCY_WEIGHT', 'MAX_DAILY_VAR')),
    -- Instrument, classe d'actifs ou devise visés ; vide : la règle générale du type
    target       TEXT,
    -- Part maximale de la valeur du portefeuille : 0.4000 = 40 %
    threshold    NUMERIC(6, 4) NOT NULL CHECK (threshold > 0 AND threshold <= 1),
    severity     TEXT          NOT NULL CHECK (severity IN ('BLOCK', 'WARN')),
    updated_at   TIMESTAMPTZ   NOT NULL,
    -- La VaR porte sur tout le portefeuille
    CHECK (kind <> 'MAX_DAILY_VAR' OR target IS NULL)
);

-- Une seule règle par type et par cible
CREATE UNIQUE INDEX risk_limits_rule_idx ON risk_limits (portfolio_id, kind, coalesce(target, ''));
