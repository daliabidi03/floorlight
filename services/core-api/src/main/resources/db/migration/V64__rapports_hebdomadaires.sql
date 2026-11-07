-- Rapport hebdomadaire de chaque portefeuille (EXT-12, ADR-040 D5) : une photographie, en ajout seul.
CREATE TABLE weekly_reports (
    id UUID PRIMARY KEY,
    portfolio_id UUID NOT NULL REFERENCES portfolios (id),
    owner_id UUID NOT NULL REFERENCES users (id),
    portfolio_name TEXT NOT NULL,
    first_day DATE NOT NULL,
    last_day DATE NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    CONSTRAINT weekly_reports_one_per_week UNIQUE (portfolio_id, first_day),
    CONSTRAINT weekly_reports_week_order CHECK (first_day < last_day)
);

CREATE INDEX weekly_reports_owner_idx ON weekly_reports (owner_id, first_day DESC);
