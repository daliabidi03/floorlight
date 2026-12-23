-- Concours privés entre amis (EXT-244, ADR-112) : un code d'invitation ; null pour un concours public
ALTER TABLE core.competitions
    ADD COLUMN join_code TEXT UNIQUE CHECK (join_code ~ '^[A-Z2-9]{8}$');
