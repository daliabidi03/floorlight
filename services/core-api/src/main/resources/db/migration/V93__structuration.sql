-- Le module de structuration (EXT-145, EXT-146, ADR-090) : portefeuilles modèles et politiques de
-- diversification. L'analyste construit et publie ; l'administration valide les politiques ; le
-- trader lit ce qui est publié et peut adopter une politique comme limites de son portefeuille,
-- jamais un ordre passé à sa place.
INSERT INTO permissions (code, description)
VALUES ('structuring:manage', 'Construire des portefeuilles modèles, des politiques et des produits structurés'),
       ('structuring:read', 'Lire les portefeuilles modèles et les politiques publiés'),
       ('diversification_policy:approve', 'Valider ou refuser une politique de diversification');

INSERT INTO role_permissions (role_code, permission_code)
VALUES ('ANALYST', 'structuring:manage'),
       ('ADMIN', 'structuring:manage'),
       ('TRADER', 'structuring:read'),
       ('INSTRUCTOR', 'structuring:read'),
       ('ANALYST', 'structuring:read'),
       ('ADMIN', 'structuring:read'),
       ('ADMIN', 'diversification_policy:approve');

CREATE TABLE model_portfolios
(
    id                 UUID PRIMARY KEY,
    owner_id           UUID        NOT NULL REFERENCES users (id),
    name               TEXT        NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),
    description        TEXT        NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
    reference_currency TEXT        NOT NULL CHECK (reference_currency ~ '^[A-Z]{3}$'),
    is_published       BOOLEAN     NOT NULL DEFAULT FALSE,
    created_at         TIMESTAMPTZ NOT NULL,
    published_at       TIMESTAMPTZ
);
CREATE INDEX model_portfolios_published ON model_portfolios (published_at DESC) WHERE is_published;

CREATE TABLE model_portfolio_lines
(
    model_id UUID          NOT NULL REFERENCES model_portfolios (id) ON DELETE CASCADE,
    symbol   TEXT          NOT NULL,
    -- Part du portefeuille : 0.2500 = 25 %
    weight   NUMERIC(6, 4) NOT NULL CHECK (weight > 0 AND weight <= 1),
    PRIMARY KEY (model_id, symbol)
);

CREATE TABLE diversification_policies
(
    id          UUID PRIMARY KEY,
    author_id   UUID        NOT NULL REFERENCES users (id),
    name        TEXT        NOT NULL CHECK (char_length(name) BETWEEN 3 AND 80),
    description TEXT        NOT NULL DEFAULT '' CHECK (char_length(description) <= 300),
    status      TEXT        NOT NULL CHECK (status IN ('PROPOSED', 'APPROVED', 'REJECTED')),
    review_note TEXT        CHECK (char_length(review_note) <= 300),
    reviewed_by UUID REFERENCES users (id),
    reviewed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE diversification_policy_rules
(
    policy_id UUID          NOT NULL REFERENCES diversification_policies (id) ON DELETE CASCADE,
    kind      TEXT          NOT NULL CHECK (kind IN ('MAX_POSITION_WEIGHT', 'MAX_ASSET_CLASS_WEIGHT',
                                                     'MAX_CURRENCY_WEIGHT', 'MAX_SECTOR_WEIGHT',
                                                     'MAX_ZONE_WEIGHT')),
    -- Vide : la règle générale du type
    target    TEXT,
    threshold NUMERIC(6, 4) NOT NULL CHECK (threshold > 0 AND threshold <= 1),
    severity  TEXT          NOT NULL CHECK (severity IN ('BLOCK', 'WARN'))
);
CREATE INDEX diversification_policy_rules_policy ON diversification_policy_rules (policy_id);
