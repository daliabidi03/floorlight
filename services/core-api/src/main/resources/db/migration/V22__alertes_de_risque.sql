-- Alertes de risque : une limite du portefeuille dépassée après un ordre, après un changement de
-- limites ou par le seul mouvement des cours (RSK-04 ; ADR-012 D17), tranche C6c-2. Ouverte au premier
-- contrôle qui la trouve dépassée, refermée quand la mesure repasse sous le seuil.

CREATE TABLE risk_alerts
(
    id                  UUID PRIMARY KEY,
    portfolio_id        UUID          NOT NULL REFERENCES portfolios (id),
    owner_id            UUID          NOT NULL REFERENCES users (id),
    kind                TEXT          NOT NULL CHECK (kind IN ('MAX_POSITION_WEIGHT', 'MAX_ASSET_CLASS_WEIGHT',
                                                               'MAX_CURRENCY_WEIGHT', 'MAX_DAILY_VAR')),
    -- Instrument, classe d'actifs ou devise ; vide pour la VaR du portefeuille
    subject             TEXT,
    severity            TEXT          NOT NULL CHECK (severity IN ('BLOCK', 'WARN')),
    threshold           NUMERIC(6, 4) NOT NULL CHECK (threshold > 0 AND threshold <= 1),
    observed_at_opening NUMERIC(10, 6) NOT NULL,
    latest_observed     NUMERIC(10, 6) NOT NULL,
    cause               TEXT          NOT NULL CHECK (cause IN ('AFTER_TRADE', 'MARKET_MOVE', 'LIMIT_CHANGE')),
    opened_at           TIMESTAMPTZ   NOT NULL,
    checked_at          TIMESTAMPTZ   NOT NULL,
    resolved_at         TIMESTAMPTZ,
    acknowledged_at     TIMESTAMPTZ,
    version             BIGINT        NOT NULL DEFAULT 0,
    CHECK ((kind = 'MAX_DAILY_VAR') = (subject IS NULL))
);

-- Une seule alerte ouverte par limite et par cible
CREATE UNIQUE INDEX risk_alerts_one_open_idx ON risk_alerts (portfolio_id, kind, coalesce(subject, ''))
    WHERE resolved_at IS NULL;

CREATE INDEX risk_alerts_portfolio_idx ON risk_alerts (portfolio_id, opened_at DESC);
