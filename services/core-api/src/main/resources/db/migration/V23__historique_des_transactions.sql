-- Historique des transactions d'un utilisateur, tous portefeuilles confondus (TRD-05 ; ADR-012 D18),
-- tranche C7a : les exécutions sont retrouvées par le propriétaire de leur ordre.

CREATE INDEX orders_owner_idx ON orders (owner_id);
