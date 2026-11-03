-- L'Arène, défis et badges (FOR-06 ; ADR-026 D5-D6) : la première réussite constatée de chaque défi,
-- datée de l'événement qui l'a remplie. Le catalogue des défis est dans le code (Challenge) ; un
-- défi réussi donne son badge.
CREATE TABLE challenge_completions
(
    user_id        UUID        NOT NULL REFERENCES users (id),
    challenge_code TEXT        NOT NULL CHECK (challenge_code ~ '^[A-Z][A-Z0-9_]*$'),
    achieved_at    TIMESTAMPTZ NOT NULL,
    recorded_at    TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, challenge_code)
);

CREATE INDEX challenge_completions_code_idx ON challenge_completions (challenge_code);
