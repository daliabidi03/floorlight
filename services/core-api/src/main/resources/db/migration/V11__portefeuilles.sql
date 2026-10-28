-- Portefeuilles virtuels (TRD-04, OBJ-04, UI-03 ; ADR-012 D2, D7), tranche C1 de la Phase 4.
--
-- Liquidités tenues dans la devise de référence du portefeuille ; chaque mouvement est une ligne
-- du journal des transactions, en ajout seul (SEC-04 : aucune modification d'une transaction passée).

-- Six devises de référence (ADR-012 D2), pour le profil comme pour les portefeuilles
ALTER TABLE user_preferences DROP CONSTRAINT user_preferences_reference_currency_check;
ALTER TABLE user_preferences
    ADD CONSTRAINT user_preferences_reference_currency_check
        CHECK (reference_currency IN ('USD', 'EUR', 'GBP', 'JPY', 'CHF', 'TND'));

CREATE TABLE portfolios
(
    id                 UUID PRIMARY KEY,
    owner_id           UUID           NOT NULL REFERENCES users (id),
    name               TEXT           NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 60),
    reference_currency TEXT           NOT NULL
        CHECK (reference_currency IN ('USD', 'EUR', 'GBP', 'JPY', 'CHF', 'TND')),
    initial_capital    NUMERIC(24, 8) NOT NULL CHECK (initial_capital > 0),
    -- Jamais négatives : ni découvert ni effet de levier en Phase 4 (ADR-012 D1)
    cash               NUMERIC(24, 8) NOT NULL CHECK (cash >= 0),
    created_at         TIMESTAMPTZ    NOT NULL,
    reset_at           TIMESTAMPTZ
);

CREATE INDEX portfolios_owner_idx ON portfolios (owner_id, created_at);
-- Deux portefeuilles d'un même utilisateur ne portent pas le même nom, majuscules comprises
CREATE UNIQUE INDEX portfolios_owner_name_idx ON portfolios (owner_id, lower(name));

CREATE TABLE portfolio_transactions
(
    id             UUID PRIMARY KEY,
    portfolio_id   UUID           NOT NULL REFERENCES portfolios (id),
    -- Ordre d'écriture, pour relire le journal dans l'ordre exact
    sequence       BIGINT GENERATED ALWAYS AS IDENTITY,
    kind           TEXT           NOT NULL
        CHECK (kind IN ('INITIAL_CAPITAL', 'RESET', 'BUY', 'SELL', 'FEE')),
    -- Devise de référence du portefeuille, celle du montant et des liquidités après le mouvement
    currency       TEXT           NOT NULL
        CHECK (currency IN ('USD', 'EUR', 'GBP', 'JPY', 'CHF', 'TND')),
    -- Montant en devise de référence : positif = entrée de liquidités, négatif = sortie
    amount         NUMERIC(24, 8) NOT NULL,
    cash_after     NUMERIC(24, 8) NOT NULL CHECK (cash_after >= 0),
    symbol         TEXT,
    quantity       NUMERIC(24, 8),
    price          NUMERIC(24, 10),
    price_currency TEXT CHECK (price_currency ~ '^[A-Z]{3}$'),
    description    TEXT           NOT NULL,
    occurred_at    TIMESTAMPTZ    NOT NULL
);

CREATE INDEX portfolio_transactions_portfolio_idx ON portfolio_transactions (portfolio_id, sequence);

CREATE TRIGGER portfolio_transactions_append_only
    BEFORE UPDATE OR DELETE
    ON portfolio_transactions
    FOR EACH ROW
EXECUTE FUNCTION reject_append_only_change();

CREATE TRIGGER portfolio_transactions_no_truncate
    BEFORE TRUNCATE
    ON portfolio_transactions
    FOR EACH STATEMENT
EXECUTE FUNCTION reject_append_only_change();

COMMENT ON TABLE portfolio_transactions IS 'Journal des mouvements de liquidités, en ajout seul (SEC-04, ADR-012 D7)';
