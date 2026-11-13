-- Notifications claires (EXT-101, ADR-072) : un résumé d'une ligne avec l'objet et le chiffre clé,
-- qui (nul : « Vous »), et une clé qui regroupe les notifications répétitives à l'écran.

ALTER TABLE notifications
    ADD COLUMN summary      TEXT,
    ADD COLUMN group_key    TEXT,
    ADD COLUMN subject_name TEXT;

-- Les notifications déjà remises : leur titre tient lieu de résumé, leur type forme leur groupe
UPDATE notifications
SET summary   = title,
    group_key = type
WHERE summary IS NULL;

ALTER TABLE notifications
    ALTER COLUMN summary SET NOT NULL,
    ALTER COLUMN group_key SET NOT NULL,
    ADD CONSTRAINT notifications_summary_check CHECK (char_length(summary) BETWEEN 1 AND 160),
    ADD CONSTRAINT notifications_group_key_check CHECK (char_length(group_key) BETWEEN 1 AND 200),
    ADD CONSTRAINT notifications_subject_name_check
        CHECK (subject_name IS NULL OR char_length(subject_name) BETWEEN 1 AND 80);
