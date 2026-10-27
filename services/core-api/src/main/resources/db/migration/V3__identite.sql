-- Identité (ADR-005) : comptes, rôles et permissions fines, jetons, préférences.
-- Données personnelles minimales (SEC-05) : l'e-mail est chiffré (AES-GCM) et recherché par son
-- empreinte HMAC ; aucun mot de passe ni jeton n'est stocké en clair.

CREATE TABLE users
(
    id                            UUID PRIMARY KEY,
    -- HMAC-SHA256 de l'e-mail normalisé : recherche sans déchiffrer ; NULL après suppression du compte
    email_lookup                  TEXT UNIQUE,
    email_encrypted               BYTEA,
    display_name                  TEXT        NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 40),
    -- Argon2id ; NULL tant qu'un collaborateur invité n'a pas choisi son mot de passe, et après suppression
    password_hash                 TEXT,
    account_type                  TEXT        NOT NULL CHECK (account_type IN ('COLLABORATOR', 'CLIENT')),
    status                        TEXT        NOT NULL
        CHECK (status IN ('PENDING_VERIFICATION', 'INVITED', 'ACTIVE', 'DISABLED', 'DELETED')),
    failed_login_count            INT         NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0),
    locked_until                  TIMESTAMPTZ,
    is_totp_enabled               BOOLEAN     NOT NULL DEFAULT FALSE,
    totp_secret_encrypted         BYTEA,
    -- Secret proposé pendant l'activation de la 2FA, en attente du premier code valide
    pending_totp_secret_encrypted BYTEA,
    -- Dernier pas de temps TOTP accepté : un code déjà utilisé est refusé (rejeu)
    last_totp_time_step           BIGINT,
    created_at                    TIMESTAMPTZ NOT NULL,
    updated_at                    TIMESTAMPTZ NOT NULL,
    last_login_at                 TIMESTAMPTZ,
    version                       BIGINT      NOT NULL DEFAULT 0
);

CREATE INDEX users_status_idx ON users (status);
CREATE INDEX users_display_name_idx ON users (lower(display_name));

CREATE TABLE roles
(
    code        TEXT PRIMARY KEY,
    label       TEXT    NOT NULL,
    description TEXT    NOT NULL,
    -- ADMIN et INSTRUCTOR sont réservés aux comptes collaborateurs (CTX-01)
    is_reserved_for_collaborators BOOLEAN NOT NULL
);

CREATE TABLE permissions
(
    code        TEXT PRIMARY KEY CHECK (code ~ '^[a-z_]+:[a-z_]+$'),
    description TEXT NOT NULL
);

CREATE TABLE role_permissions
(
    role_code       TEXT NOT NULL REFERENCES roles (code),
    permission_code TEXT NOT NULL REFERENCES permissions (code),
    PRIMARY KEY (role_code, permission_code)
);

CREATE TABLE user_roles
(
    user_id    UUID        NOT NULL REFERENCES users (id),
    role_code  TEXT        NOT NULL REFERENCES roles (code),
    granted_by UUID REFERENCES users (id),
    granted_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, role_code)
);

CREATE TABLE refresh_tokens
(
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id),
    -- SHA-256 du jeton : la valeur elle-même n'existe que dans le cookie du navigateur
    token_hash TEXT        NOT NULL UNIQUE,
    -- Tous les jetons issus d'une même connexion : la réutilisation d'un ancien jeton révoque la famille
    family_id  UUID        NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ
);

CREATE INDEX refresh_tokens_family_idx ON refresh_tokens (family_id);
CREATE INDEX refresh_tokens_user_idx ON refresh_tokens (user_id);

CREATE TABLE verification_tokens
(
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id),
    purpose    TEXT        NOT NULL
        CHECK (purpose IN ('EMAIL_VERIFICATION', 'PASSWORD_RESET', 'INVITATION', 'TOTP_LOGIN')),
    token_hash TEXT        NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ
);

CREATE INDEX verification_tokens_user_idx ON verification_tokens (user_id, purpose);

CREATE TABLE user_preferences
(
    user_id               UUID PRIMARY KEY REFERENCES users (id),
    theme                 TEXT        NOT NULL CHECK (theme IN ('DARK', 'LIGHT')),
    interface_mode        TEXT        NOT NULL CHECK (interface_mode IN ('DISCOVERY', 'PRO')),
    is_colorblind_palette BOOLEAN     NOT NULL,
    reference_currency    TEXT        NOT NULL CHECK (reference_currency IN ('USD', 'EUR', 'TND')),
    timezone              TEXT        NOT NULL,
    updated_at            TIMESTAMPTZ NOT NULL
);

-- Catalogue des rôles et des permissions (ADR-005 §4). Chaque phase branche le contrôle de ses
-- permissions ; celles de la Phase 2 sont user:* et audit:*.
INSERT INTO roles (code, label, description, is_reserved_for_collaborators)
VALUES ('ADMIN', 'Administrateur', 'Gère les comptes, les rôles, les paramètres et consulte le journal d''audit.', TRUE),
       ('INSTRUCTOR', 'Formateur', 'Gère les contenus pédagogiques, les concours et les scénarios de marché.', TRUE),
       ('ANALYST', 'Analyste', 'Utilise le Risk Lab : stress testing bancaire et actuariat.', FALSE),
       ('TRADER', 'Trader', 'Trade, gère ses portefeuilles, apprend et participe aux concours.', FALSE);

INSERT INTO permissions (code, description)
VALUES ('market:read', 'Consulter les marchés, cotations et actualités'),
       ('order:place', 'Passer, modifier et annuler des ordres'),
       ('portfolio:manage', 'Gérer ses portefeuilles virtuels'),
       ('strategy:run', 'Créer et lancer des stratégies et des backtests'),
       ('ai:use', 'Utiliser les prédictions, recommandations et l''agent IA'),
       ('academy:learn', 'Suivre les parcours, exercices et quiz de l''Académie'),
       ('arena:compete', 'Participer aux concours et aux défis'),
       ('stress_test:run', 'Lancer et consulter des stress tests bancaires'),
       ('actuarial:use', 'Utiliser le module d''actuariat'),
       ('learning_content:manage', 'Gérer les contenus pédagogiques'),
       ('competition:manage', 'Créer et gérer les concours et les défis'),
       ('market_scenario:manage', 'Gérer les scénarios de marché'),
       ('learner_progress:read', 'Consulter la progression des apprenants'),
       ('user:read', 'Consulter les comptes utilisateurs'),
       ('user:manage', 'Inviter, modifier, désactiver des comptes et attribuer des rôles'),
       ('audit:read', 'Consulter le journal d''audit'),
       ('audit:verify', 'Vérifier l''intégrité du journal d''audit'),
       ('market_data:manage', 'Gérer les données de marché et les actualités'),
       ('simulation_settings:manage', 'Modifier les paramètres de simulation'),
       ('ai_model:manage', 'Gérer les modèles d''IA'),
       ('ai_data:manage', 'Gérer les données des modèles d''IA'),
       ('stress_scenario:manage', 'Gérer les scénarios de stress et leurs seuils'),
       ('results:read', 'Consulter les résultats de toutes les simulations'),
       ('statistics:read', 'Consulter les statistiques de la plateforme'),
       ('supervision:read', 'Superviser l''état des services');

INSERT INTO role_permissions (role_code, permission_code)
VALUES ('TRADER', 'market:read'), ('TRADER', 'order:place'), ('TRADER', 'portfolio:manage'),
       ('TRADER', 'strategy:run'), ('TRADER', 'ai:use'), ('TRADER', 'academy:learn'),
       ('TRADER', 'arena:compete'),
       ('ANALYST', 'market:read'), ('ANALYST', 'strategy:run'), ('ANALYST', 'ai:use'),
       ('ANALYST', 'academy:learn'), ('ANALYST', 'arena:compete'), ('ANALYST', 'stress_test:run'),
       ('ANALYST', 'actuarial:use'),
       ('INSTRUCTOR', 'market:read'), ('INSTRUCTOR', 'academy:learn'), ('INSTRUCTOR', 'arena:compete'),
       ('INSTRUCTOR', 'learning_content:manage'), ('INSTRUCTOR', 'competition:manage'),
       ('INSTRUCTOR', 'market_scenario:manage'), ('INSTRUCTOR', 'learner_progress:read');

-- L'administrateur reçoit toutes les permissions du catalogue
INSERT INTO role_permissions (role_code, permission_code)
SELECT 'ADMIN', code
FROM permissions;
