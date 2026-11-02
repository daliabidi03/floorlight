-- Vues enregistrées des écrans d'administration (refonte 2, ADR-022 D11) : les filtres, les
-- colonnes et le tri qu'un administrateur nomme pour les retrouver. Préférences personnelles :
-- effacées avec le compte, citées dans l'export de ses données (SEC-05).
CREATE TABLE saved_views
(
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id),
    screen     TEXT        NOT NULL CHECK (screen IN ('ADMIN_USERS', 'ADMIN_AUDIT', 'ADMIN_INSTRUMENTS')),
    name       TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
    -- Un objet JSON de 4 000 octets au plus : l'état de l'écran, jamais une donnée de la plateforme
    state      JSONB       NOT NULL CHECK (jsonb_typeof(state) = 'object' AND octet_length(state::text) <= 4000),
    created_at TIMESTAMPTZ NOT NULL,
    -- L'index de cette contrainte sert aussi la lecture des vues d'un écran
    UNIQUE (user_id, screen, name)
);
