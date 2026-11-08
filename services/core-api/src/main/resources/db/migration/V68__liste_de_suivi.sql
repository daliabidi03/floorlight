-- Liste de suivi (EXT-42, ADR-048 D1) : les instruments qu'un utilisateur suit, une ligne par
-- instrument, 50 au plus (règle tenue par le service). Le symbole a la forme de ceux du catalogue.
CREATE TABLE watchlist_items (
    user_id uuid NOT NULL REFERENCES users (id),
    symbol text NOT NULL CHECK (symbol ~ '^[A-Z0-9][A-Z0-9-]{0,19}$'),
    added_at timestamptz NOT NULL,
    PRIMARY KEY (user_id, symbol)
);

-- Trois widgets de plus (liste de suivi, carte de chaleur, calendrier macroéconomique) : une
-- disposition compte jusqu'à 16 widgets, chacun au plus une fois (règle du service)
ALTER TABLE dashboard_layouts DROP CONSTRAINT dashboard_layouts_widgets_check;
ALTER TABLE dashboard_layouts
    ADD CONSTRAINT dashboard_layouts_widgets_check CHECK (widgets ~ '^([A-Z_]+(,[A-Z_]+){0,15})?$');
