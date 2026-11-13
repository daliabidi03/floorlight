-- Le résultat réalisé d'une vente, gardé avec son mouvement (EXT-89, ADR-065) : le tableau de bord
-- l'affiche dans son historique. Calculé à l'inscription de la vente (prix moyen d'achat de la
-- position, F-TRD-09) ; vide pour un achat, des frais, un mouvement de liquidités et les ventes
-- inscrites avant cette migration. Le journal reste en ajout seul : la colonne n'est jamais modifiée.
ALTER TABLE portfolio_transactions ADD COLUMN realized_pnl NUMERIC(24, 8);
