-- Interface simplifiée (étape A du 28/10/2026, ADR-004 §4) : un seul mode, guidé, et une seule
-- palette gain / perte. Le thème n'est plus imposé : vide tant que l'utilisateur n'a rien choisi,
-- l'interface suit alors la préférence de son système (sombre ou clair).

ALTER TABLE user_preferences
    DROP COLUMN interface_mode,
    DROP COLUMN is_colorblind_palette,
    ALTER COLUMN theme DROP NOT NULL;
