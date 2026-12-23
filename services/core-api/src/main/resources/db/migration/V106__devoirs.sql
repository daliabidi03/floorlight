-- Devoirs corrigés seuls (EXT-244, ADR-112) : des quiz de leçons à réussir avant une date
CREATE TABLE core.homework
(
    id           UUID PRIMARY KEY,
    title        TEXT        NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 90),
    instructions TEXT        NOT NULL CHECK (char_length(instructions) <= 500),
    due_at       TIMESTAMPTZ NOT NULL,
    created_by   UUID        NOT NULL REFERENCES core.users (id),
    created_at   TIMESTAMPTZ NOT NULL,
    archived_at  TIMESTAMPTZ
);

CREATE TABLE core.homework_lessons
(
    homework_id UUID     NOT NULL REFERENCES core.homework (id),
    lesson_slug TEXT     NOT NULL REFERENCES core.lessons (slug) ON DELETE CASCADE,
    position    SMALLINT NOT NULL CHECK (position > 0),
    PRIMARY KEY (homework_id, lesson_slug)
);
