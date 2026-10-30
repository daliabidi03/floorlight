-- Cohortes des clients de démonstration (ADR-017) : chaque rejeu de « task seed:demo » crée une
-- cohorte numérotée. Retirer une cohorte désactive ses comptes sans rien effacer : exécutions,
-- mouvements de liquidités, mesures de risque et journal d'audit sont en ajout seul (SEC-04).
ALTER TABLE users ADD COLUMN demo_cohort integer CHECK (demo_cohort > 0);

-- Clients de démonstration créés avant les cohortes : ils forment la première
UPDATE users SET demo_cohort = 1 WHERE is_demo;

ALTER TABLE users ADD CONSTRAINT users_demo_has_cohort CHECK (is_demo = (demo_cohort IS NOT NULL));

DROP INDEX users_demo_idx;
CREATE INDEX users_demo_idx ON users (demo_cohort, status) WHERE is_demo;
