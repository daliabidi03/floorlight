-- Clients de démonstration (étape E, ADR-017) : comptes TRADER créés par « task seed:demo » en
-- développement, étiquetés « Démonstration » partout où ils apparaissent. Index partiel : les
-- statistiques séparent ces comptes des vrais, la réinitialisation les retrouve.
ALTER TABLE users ADD COLUMN is_demo boolean NOT NULL DEFAULT false;

CREATE INDEX users_demo_idx ON users (id) WHERE is_demo;
