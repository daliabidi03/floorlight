-- L'Arène animée par le formateur (EXT-155, EXT-156, ADR-093) : un concours naît brouillon et ne se
-- montre aux élèves qu'une fois publié ; le formateur y écrit des annonces. Les concours d'avant
-- restent visibles : ils sont publiés à leur date de création.
ALTER TABLE competitions ADD COLUMN published_at TIMESTAMPTZ;
UPDATE competitions SET published_at = created_at WHERE published_at IS NULL;

CREATE TABLE competition_announcements
(
    id             UUID PRIMARY KEY,
    competition_id UUID        NOT NULL REFERENCES competitions (id),
    author_id      UUID        NOT NULL REFERENCES users (id),
    message        TEXT        NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500),
    created_at     TIMESTAMPTZ NOT NULL
);
CREATE INDEX competition_announcements_competition
    ON competition_announcements (competition_id, created_at DESC);
