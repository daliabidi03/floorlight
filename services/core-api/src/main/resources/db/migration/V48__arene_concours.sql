-- L'Arène, concours (FOR-06 ; ADR-026 D1 à D4).

-- Portefeuille de concours (D1) : un type, et une fenêtre de trading hors de laquelle aucun ordre ne
-- se passe ni ne s'exécute. Les portefeuilles existants sont personnels, sans fenêtre.
ALTER TABLE portfolios
    ADD COLUMN kind TEXT NOT NULL DEFAULT 'PERSONAL' CHECK (kind IN ('PERSONAL', 'COMPETITION')),
    ADD COLUMN trading_opens_at TIMESTAMPTZ,
    ADD COLUMN trading_closes_at TIMESTAMPTZ,
    ADD CONSTRAINT portfolios_trading_window_check CHECK (
        (kind = 'PERSONAL' AND trading_opens_at IS NULL AND trading_closes_at IS NULL)
        OR (kind = 'COMPETITION' AND trading_opens_at < trading_closes_at));

CREATE TABLE competitions
(
    id                 UUID PRIMARY KEY,
    title              TEXT        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 80),
    description        TEXT        NOT NULL CHECK (char_length(btrim(description)) BETWEEN 1 AND 1000),
    rules              TEXT        NOT NULL CHECK (char_length(btrim(rules)) BETWEEN 1 AND 2000),
    starts_at          TIMESTAMPTZ NOT NULL,
    ends_at            TIMESTAMPTZ NOT NULL,
    initial_capital    NUMERIC(24, 8) NOT NULL CHECK (initial_capital > 0),
    reference_currency TEXT        NOT NULL CHECK (reference_currency IN ('USD', 'EUR', 'GBP', 'JPY', 'CHF', 'TND')),
    created_by         UUID        NOT NULL REFERENCES users (id),
    created_at         TIMESTAMPTZ NOT NULL,
    updated_at         TIMESTAMPTZ NOT NULL,
    archived_at        TIMESTAMPTZ,
    -- Classement final figé (D2) : une fois, après la fin
    finalized_at       TIMESTAMPTZ,
    CHECK (starts_at < ends_at)
);

CREATE INDEX competitions_ends_at_idx ON competitions (ends_at) WHERE finalized_at IS NULL;

-- Une inscription par élève et par concours, chacune avec son portefeuille dédié (D3)
CREATE TABLE competition_entries
(
    competition_id UUID        NOT NULL REFERENCES competitions (id),
    user_id        UUID        NOT NULL REFERENCES users (id),
    portfolio_id   UUID        NOT NULL UNIQUE REFERENCES portfolios (id),
    joined_at      TIMESTAMPTZ NOT NULL,
    final_rank     INTEGER CHECK (final_rank >= 1),
    final_return   DOUBLE PRECISION,
    final_drawdown DOUBLE PRECISION,
    final_score    DOUBLE PRECISION,
    final_value    NUMERIC(24, 8),
    PRIMARY KEY (competition_id, user_id)
);

CREATE INDEX competition_entries_user_idx ON competition_entries (user_id, joined_at DESC);

-- Valeur de chaque portefeuille de concours, relevée à l'inscription, chaque heure et à la fin (D2)
CREATE TABLE competition_snapshots
(
    portfolio_id UUID           NOT NULL REFERENCES portfolios (id),
    taken_at     TIMESTAMPTZ    NOT NULL,
    total_value  NUMERIC(24, 8) NOT NULL CHECK (total_value >= 0),
    PRIMARY KEY (portfolio_id, taken_at)
);

-- Le mot du classement, au glossaire central (EXT-08), relié à la leçon du rendement ajusté au risque
INSERT INTO glossary_terms (code, category, term, definition, example, lesson_slug)
VALUES
('competition-score', 'RISK', $$Score ajusté au risque$$,
 $$Note d'un portefeuille de concours dans l'Arène : son rendement, diminué de la moitié de son drawdown maximal. À rendement égal, celui qui a moins chuté en chemin passe devant.$$,
 $$Rendement +8 % et drawdown maximal 6 % : score = 8 − ½ × 6 = +5 points.$$,
 'sharpe-et-sortino');
