-- Historique des conversations avec Dali (EXT-116, ADR-082) : chaque conversation de chaque compte,
-- reprise, renommée, supprimée ou exportée par son titulaire seul. Le titre, chaque question et
-- chaque réponse sont chiffrés en AES-GCM par core-api (SEC-03) : la base ne garde aucun texte
-- lisible. Un administrateur n'en voit que des compteurs. Un compte effacé perd ses conversations.
CREATE TABLE dali_conversations
(
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title      BYTEA       NOT NULL,
    created_at TIMESTAMPTZ NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL,
    CHECK (updated_at >= created_at)
);

-- La liste d'un compte, la plus récente d'abord
CREATE INDEX dali_conversations_by_user ON dali_conversations (user_id, updated_at DESC);

-- Un échange : la question, puis la réponse telle que Dali l'a rendue (JSON), chiffrées
CREATE TABLE dali_exchanges
(
    conversation_id UUID        NOT NULL REFERENCES dali_conversations (id) ON DELETE CASCADE,
    position        INTEGER     NOT NULL CHECK (position >= 1),
    question        BYTEA       NOT NULL,
    answer          BYTEA       NOT NULL,
    asked_at        TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (conversation_id, position)
);
