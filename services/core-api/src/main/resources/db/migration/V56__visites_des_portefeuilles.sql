-- Ce qui a changé depuis la dernière visite du tableau de bord (UI-02, ADR-036) : la valeur et
-- l'heure de cette visite, puis celles de la précédente, point de comparaison de l'écran.
CREATE TABLE portfolio_visits (
    portfolio_id         uuid PRIMARY KEY REFERENCES portfolios (id) ON DELETE CASCADE,
    visited_at           timestamptz NOT NULL,
    total_value          numeric(24, 8) NOT NULL,
    previous_visited_at  timestamptz,
    previous_total_value numeric(24, 8)
);
