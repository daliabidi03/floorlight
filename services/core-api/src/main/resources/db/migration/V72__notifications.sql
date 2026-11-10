-- Notifications, préférences, alertes de prix et annonces (EXT-53 à EXT-55, ADR-052).

-- Les notifications de chaque compte, rédigées par le serveur ; lues quand read_at est rempli
CREATE TABLE notifications
(
    id         UUID PRIMARY KEY,
    user_id    UUID        NOT NULL REFERENCES users (id),
    type       TEXT        NOT NULL CHECK (type IN ('ORDER_EXECUTED', 'ORDER_REJECTED', 'STOP_TRIGGERED', 'PRICE_ALERT',
                                                    'JOB_FINISHED', 'GAME_LEVEL', 'COMPETITION_RESULT', 'SECURITY',
                                                    'ANNOUNCEMENT')),
    title      TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    body       TEXT        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
    -- Une adresse de Floorlight seulement, jamais d'un autre site
    link       TEXT CHECK (link IS NULL OR (link LIKE '/%' AND link NOT LIKE '//%')),
    created_at TIMESTAMPTZ NOT NULL,
    read_at    TIMESTAMPTZ
);
CREATE INDEX notifications_user_recent_idx ON notifications (user_id, created_at DESC);
CREATE INDEX notifications_user_unread_idx ON notifications (user_id) WHERE read_at IS NULL;

-- Le choix de chaque compte, type par type : un type absent arrive dans l'application
CREATE TABLE notification_preferences
(
    user_id    UUID        NOT NULL REFERENCES users (id),
    type       TEXT        NOT NULL CHECK (type IN ('ORDER_EXECUTED', 'ORDER_REJECTED', 'STOP_TRIGGERED', 'PRICE_ALERT',
                                                    'JOB_FINISHED', 'GAME_LEVEL', 'COMPETITION_RESULT', 'SECURITY',
                                                    'ANNOUNCEMENT')),
    channel    TEXT        NOT NULL CHECK (channel IN ('APP', 'EMAIL', 'OFF')),
    updated_at TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, type),
    -- L'e-mail d'une alerte de sécurité part toujours : seule la cloche se règle (ADR-052 D3)
    CHECK (type <> 'SECURITY' OR channel <> 'EMAIL')
);

-- Les alertes de prix : une fois déclenchées, elles s'éteignent (triggered_at rempli)
CREATE TABLE price_alerts
(
    id            UUID PRIMARY KEY,
    user_id       UUID           NOT NULL REFERENCES users (id),
    symbol        TEXT           NOT NULL CHECK (char_length(symbol) BETWEEN 1 AND 32),
    direction     TEXT           NOT NULL CHECK (direction IN ('ABOVE', 'BELOW')),
    threshold     NUMERIC(24, 8) NOT NULL CHECK (threshold > 0),
    created_at    TIMESTAMPTZ    NOT NULL,
    triggered_at  TIMESTAMPTZ,
    trigger_price NUMERIC(24, 8),
    CHECK ((triggered_at IS NULL) = (trigger_price IS NULL))
);
CREATE INDEX price_alerts_user_idx ON price_alerts (user_id, created_at DESC);
CREATE INDEX price_alerts_waiting_idx ON price_alerts (symbol) WHERE triggered_at IS NULL;

-- L'historique des annonces de l'administration : à tous, ou aux comptes d'un rôle
CREATE TABLE announcements
(
    id         UUID PRIMARY KEY,
    author_id  UUID        NOT NULL REFERENCES users (id),
    audience   TEXT        NOT NULL CHECK (audience IN ('ALL', 'ADMIN', 'INSTRUCTOR', 'ANALYST', 'TRADER')),
    title      TEXT        NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    body       TEXT        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
    recipients INTEGER     NOT NULL CHECK (recipients >= 0),
    sent_at    TIMESTAMPTZ NOT NULL
);
CREATE INDEX announcements_recent_idx ON announcements (sent_at DESC);

-- Envoyer une annonce : une permission nouvelle, au seul rôle ADMIN (ADR-052 D5)
INSERT INTO permissions (code, description)
VALUES ('announcements:send', 'Envoyer une annonce à tous les comptes ou aux comptes d''un rôle');

INSERT INTO role_permissions (role_code, permission_code)
VALUES ('ADMIN', 'announcements:send');
