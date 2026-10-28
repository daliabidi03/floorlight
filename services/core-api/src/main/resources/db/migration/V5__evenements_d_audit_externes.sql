-- Actions d'audit reçues des autres services (market-engine, puis ai-service et risk-lab ;
-- ADR-007 D12). Livrées au moins une fois : chaque événement n'est inscrit qu'une fois au journal
-- chaîné, même reçu plusieurs fois (son identifiant est retenu ici).

CREATE TABLE audit_external_events
(
    event_id    UUID PRIMARY KEY,
    service     TEXT        NOT NULL CHECK (service ~ '^[a-z][a-z-]{1,39}$'),
    received_at TIMESTAMPTZ NOT NULL
);
