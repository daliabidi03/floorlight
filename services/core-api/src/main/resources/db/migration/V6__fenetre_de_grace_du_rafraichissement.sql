-- Fenêtre de grâce du rafraîchissement (ADR-005 §1, problème n° 6 de la Phase 3).
-- Un jeton remplacé garde, chiffrée en AES-GCM (SEC-03), la paire de jetons remise à sa rotation.
-- Présenté de nouveau pendant la fenêtre de grâce (10 s), il rend la même paire au lieu de fermer
-- la session. La paire est effacée après la fenêtre (purge chaque minute).

ALTER TABLE refresh_tokens
    ADD COLUMN successor_id                   UUID REFERENCES refresh_tokens (id),
    ADD COLUMN issued_access_token            BYTEA,
    ADD COLUMN issued_access_token_expires_at TIMESTAMPTZ,
    ADD COLUMN issued_refresh_token           BYTEA,
    -- Une paire n'existe que pour un jeton remplacé, et toujours complète
    ADD CONSTRAINT refresh_tokens_issued_pair_check CHECK (
        (issued_access_token IS NULL AND issued_access_token_expires_at IS NULL AND issued_refresh_token IS NULL)
        OR (successor_id IS NOT NULL AND revoked_at IS NOT NULL
            AND issued_access_token IS NOT NULL
            AND issued_access_token_expires_at IS NOT NULL
            AND issued_refresh_token IS NOT NULL));

-- Purge : seules les lignes qui gardent encore une paire sont parcourues
CREATE INDEX refresh_tokens_issued_pair_idx ON refresh_tokens (revoked_at) WHERE issued_refresh_token IS NOT NULL;
