-- Quiz, évaluations de fin de parcours et progression (Phase 6, tranche 6b ; FOR-07, FOR-08,
-- ADR-023 D8). Les questions viennent des mêmes fichiers que les leçons (migration Java V42) ; les
-- bonnes réponses ne quittent la base qu'après la réponse de l'élève.

CREATE TABLE quiz_questions
(
    lesson_slug  TEXT     NOT NULL REFERENCES lessons (slug) ON DELETE CASCADE,
    position     SMALLINT NOT NULL CHECK (position > 0),
    prompt       TEXT     NOT NULL CHECK (char_length(prompt) BETWEEN 1 AND 400),
    -- De 3 à 5 réponses possibles, dans l'ordre affiché
    choices      JSONB    NOT NULL CHECK (jsonb_typeof(choices) = 'array'
        AND jsonb_array_length(choices) BETWEEN 3 AND 5),
    answer_index SMALLINT NOT NULL CHECK (answer_index >= 0),
    explanation  TEXT     NOT NULL CHECK (char_length(explanation) BETWEEN 1 AND 600),
    PRIMARY KEY (lesson_slug, position)
);

-- Une tentative : le quiz d'une leçon (corrigé dès l'envoi) ou l'évaluation d'un parcours (tirée
-- au sort, puis corrigée une seule fois)
CREATE TABLE quiz_attempts
(
    id           UUID PRIMARY KEY,
    user_id      UUID        NOT NULL REFERENCES users (id),
    kind         TEXT        NOT NULL CHECK (kind IN ('LESSON', 'EVALUATION')),
    lesson_slug  TEXT REFERENCES lessons (slug) ON DELETE CASCADE,
    course_level TEXT REFERENCES courses (level),
    -- Les questions posées, dans l'ordre : [{"lessonSlug": …, "position": …}]
    questions    JSONB       NOT NULL CHECK (jsonb_typeof(questions) = 'array'),
    -- Les réponses choisies, une par question, une fois l'envoi fait
    answers      JSONB CHECK (answers IS NULL OR jsonb_typeof(answers) = 'array'),
    score        SMALLINT CHECK (score >= 0),
    is_passed    BOOLEAN,
    started_at   TIMESTAMPTZ NOT NULL,
    submitted_at TIMESTAMPTZ,
    CHECK ((kind = 'LESSON') = (lesson_slug IS NOT NULL)),
    CHECK ((kind = 'EVALUATION') = (course_level IS NOT NULL)),
    CHECK ((submitted_at IS NULL) = (answers IS NULL) AND (answers IS NULL) = (score IS NULL)
        AND (score IS NULL) = (is_passed IS NULL))
);
CREATE INDEX quiz_attempts_user_submitted ON quiz_attempts (user_id, submitted_at DESC);

-- Première lecture de chaque leçon par chaque élève
CREATE TABLE lesson_reads
(
    user_id     UUID        NOT NULL REFERENCES users (id),
    lesson_slug TEXT        NOT NULL REFERENCES lessons (slug) ON DELETE CASCADE,
    read_at     TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, lesson_slug)
);
