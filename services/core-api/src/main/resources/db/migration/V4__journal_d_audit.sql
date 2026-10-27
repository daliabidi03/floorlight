-- Journal d'audit en ajout seul, chaîné par HMAC-SHA256 (SEC-07, EXT-07, ADR-005 §5).
-- Chaque ligne contient l'empreinte de la précédente : modifier, supprimer ou insérer une ligne
-- casse la chaîne, et la vérification d'intégrité le détecte.

CREATE TABLE audit_logs
(
    -- Séquentiel : l'ordre de la chaîne compte (docs/modele-de-donnees.md §1)
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    occurred_at    TIMESTAMPTZ NOT NULL,
    -- UUID seul, sans clé étrangère : le journal survit à la suppression des données personnelles
    actor_id       UUID,
    actor_roles    TEXT        NOT NULL,
    action         TEXT        NOT NULL,
    target_type    TEXT,
    target_id      TEXT,
    -- Détails sans aucune donnée personnelle, valeurs texte uniquement
    details        JSONB       NOT NULL,
    correlation_id TEXT,
    previous_hash  TEXT        NOT NULL CHECK (previous_hash ~ '^[0-9a-f]{64}$'),
    hash           TEXT        NOT NULL UNIQUE CHECK (hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX audit_logs_occurred_at_idx ON audit_logs (occurred_at);
CREATE INDEX audit_logs_actor_idx ON audit_logs (actor_id);
CREATE INDEX audit_logs_action_idx ON audit_logs (action);

-- Ajout seul : toute modification ou suppression est refusée par la base elle-même.
-- Fonction générique, réutilisée en Phase 4 pour les transactions et les exécutions (SEC-04).
CREATE FUNCTION reject_append_only_change() RETURNS TRIGGER
    LANGUAGE plpgsql AS
$$
BEGIN
    RAISE EXCEPTION 'La table % est en ajout seul : % interdit', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE TRIGGER audit_logs_append_only
    BEFORE UPDATE OR DELETE
    ON audit_logs
    FOR EACH ROW
EXECUTE FUNCTION reject_append_only_change();

CREATE TRIGGER audit_logs_no_truncate
    BEFORE TRUNCATE
    ON audit_logs
    FOR EACH STATEMENT
EXECUTE FUNCTION reject_append_only_change();
