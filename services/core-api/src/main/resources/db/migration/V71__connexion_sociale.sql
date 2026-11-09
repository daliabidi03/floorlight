-- Connexion avec Google, Microsoft et Apple ; e-mails de sécurité (EXT-50 à EXT-52, ADR-051).

-- Les comptes reliés à une identité d'un fournisseur ; en attente tant que le titulaire n'a pas
-- confirmé la liaison par le lien reçu à l'adresse de son compte
CREATE TABLE external_identities
(
    id                      UUID PRIMARY KEY,
    user_id                 UUID        NOT NULL REFERENCES users (id),
    provider                TEXT        NOT NULL CHECK (provider IN ('GOOGLE', 'MICROSOFT', 'APPLE', 'TEST')),
    subject                 TEXT        NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 255),
    -- « j***@exemple.test » : assez pour reconnaître l'adresse, jamais l'adresse entière
    email_hint              TEXT        NOT NULL,
    status                  TEXT        NOT NULL CHECK (status IN ('PENDING', 'ACTIVE')),
    confirmation_token_hash TEXT UNIQUE,
    created_at              TIMESTAMPTZ NOT NULL,
    confirmed_at            TIMESTAMPTZ,
    UNIQUE (provider, subject)
);
CREATE INDEX external_identities_user_idx ON external_identities (user_id);

-- Une connexion ou une liaison commencée chez un fournisseur : 10 minutes, une seule utilisation.
-- State et cookie de liaison ne sont gardés qu'en empreinte ; le vérificateur PKCE n'est pas gardé du
-- tout : il se recalcule depuis le state et une clé du serveur (HMAC)
CREATE TABLE oidc_requests
(
    state_hash             TEXT PRIMARY KEY,
    provider               TEXT        NOT NULL,
    intent                 TEXT        NOT NULL CHECK (intent IN ('LOGIN', 'LINK')),
    user_id                UUID REFERENCES users (id),
    nonce                  TEXT        NOT NULL,
    binding_hash           TEXT        NOT NULL,
    created_at             TIMESTAMPTZ NOT NULL,
    expires_at             TIMESTAMPTZ NOT NULL,
    used_at                TIMESTAMPTZ,
    CHECK (intent = 'LOGIN' OR user_id IS NOT NULL)
);

-- Les appareils déjà vus de chaque compte : une empreinte HMAC du navigateur et du réseau
CREATE TABLE known_devices
(
    user_id      UUID        NOT NULL REFERENCES users (id),
    fingerprint  TEXT        NOT NULL,
    first_seen_at TIMESTAMPTZ NOT NULL,
    last_seen_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, fingerprint)
);

-- Changement d'adresse : la nouvelle adresse attend la confirmation reçue à cette adresse
ALTER TABLE users
    ADD COLUMN pending_email_encrypted BYTEA,
    ADD COLUMN pending_email_lookup    TEXT;

-- Deux usages nouveaux des jetons à usage unique : le ticket qui achève une connexion sociale
-- (1 minute) et la confirmation d'un changement d'adresse (24 heures)
ALTER TABLE verification_tokens DROP CONSTRAINT verification_tokens_purpose_check;
ALTER TABLE verification_tokens
    ADD CONSTRAINT verification_tokens_purpose_check
        CHECK (purpose IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET', 'INVITATION', 'TOTP_LOGIN', 'SOCIAL_LOGIN',
                           'EMAIL_CHANGE'));
