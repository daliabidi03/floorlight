-- Tableau de bord personnalisé (UI-02 ; ADR-012 D20), tranche C7c : les widgets choisis par chaque
-- utilisateur, dans leur ordre. Sans ligne, l'utilisateur a la disposition par défaut de son rôle.

CREATE TABLE dashboard_layouts
(
    user_id    UUID PRIMARY KEY REFERENCES users (id),
    -- Codes des widgets, dans l'ordre d'affichage, séparés par des virgules (12 au plus)
    widgets    TEXT        NOT NULL CHECK (widgets ~ '^([A-Z_]+(,[A-Z_]+){0,11})?$'),
    updated_at TIMESTAMPTZ NOT NULL
);
