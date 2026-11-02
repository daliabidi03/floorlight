-- Exercices pratiques (Phase 6, tranche 6c ; FOR-03, ADR-023 D11) : une consigne à réaliser dans le
-- simulateur, corrigée sur l'état réel du compte (ordres, protections, positions). Chargés par la
-- migration Java V44 depuis resources/academy/exercices.json.

CREATE TABLE exercises
(
    code            TEXT PRIMARY KEY CHECK (code ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    lesson_slug     TEXT     NOT NULL REFERENCES lessons (slug) ON DELETE CASCADE,
    position        SMALLINT NOT NULL CHECK (position > 0),
    title           TEXT     NOT NULL CHECK (char_length(title) BETWEEN 1 AND 90),
    instructions    TEXT     NOT NULL CHECK (char_length(instructions) BETWEEN 1 AND 400),
    check_type      TEXT     NOT NULL,
    -- Seuils de la vérification, par nom : {"minPercent": 4, "maxPercent": 6}
    parameters      JSONB    NOT NULL CHECK (jsonb_typeof(parameters) = 'object'),
    asset_class     TEXT CHECK (asset_class IN ('EQUITY', 'BOND', 'COMMODITY', 'FOREX')),
    simulator_label TEXT     NOT NULL,
    simulator_path  TEXT     NOT NULL CHECK (simulator_path LIKE '/%'),
    UNIQUE (lesson_slug, position)
);

-- Chaque vérification demandée par un élève, avec son explication
CREATE TABLE exercise_attempts
(
    id            UUID PRIMARY KEY,
    user_id       UUID        NOT NULL REFERENCES users (id),
    exercise_code TEXT        NOT NULL REFERENCES exercises (code) ON DELETE CASCADE,
    is_passed     BOOLEAN     NOT NULL,
    explanation   TEXT        NOT NULL,
    checked_at    TIMESTAMPTZ NOT NULL
);
CREATE INDEX exercise_attempts_user_checked ON exercise_attempts (user_id, checked_at DESC);
