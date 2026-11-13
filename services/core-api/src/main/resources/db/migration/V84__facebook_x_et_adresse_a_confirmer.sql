-- Connexion avec Facebook et X (EXT-95, ADR-070), et l'adresse demandée quand un fournisseur n'en
-- donne aucune.

ALTER TABLE external_identities DROP CONSTRAINT external_identities_provider_check;
ALTER TABLE external_identities
    ADD CONSTRAINT external_identities_provider_check
        CHECK (provider IN ('GOOGLE', 'MICROSOFT', 'APPLE', 'FACEBOOK', 'X', 'TEST'));

-- Un fournisseur qui ne donne pas d'adresse (X, souvent) : son identité attend 30 minutes que la
-- personne en saisisse une, une seule fois. Le jeton n'est gardé qu'en empreinte ; l'adresse saisie
-- sera confirmée par le lien qui y est envoyé, jamais tenue pour vérifiée
CREATE TABLE oidc_email_requests
(
    token_hash   TEXT PRIMARY KEY,
    provider     TEXT        NOT NULL,
    subject      TEXT        NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 255),
    display_name TEXT        NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL,
    expires_at   TIMESTAMPTZ NOT NULL,
    used_at      TIMESTAMPTZ
);
