-- Sessions actives du profil (EXT-102, ADR-073) : l'appareil d'une connexion (« Chrome sur macOS »),
-- gardé sur chaque jeton de sa famille ; nul pour les connexions d'avant ce champ.
ALTER TABLE refresh_tokens
    ADD COLUMN device_label TEXT CHECK (device_label IS NULL OR char_length(device_label) BETWEEN 1 AND 120);
