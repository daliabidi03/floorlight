-- Index adaptés (ADR-018 D3). Après chaque exécution, core-api cherche la protection qui attend la
-- position de l'ordre (OrderExecution) : sans index, toute la table est lue. Elle grandit d'environ
-- 1 100 lignes à chaque rejeu des clients de démonstration (ADR-017).
CREATE INDEX protections_opening_order_idx ON core.protections (opening_order_id);
