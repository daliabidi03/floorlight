package tn.esprit.floorlight.portfolio;

import java.util.Optional;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour le trading (ADR-002 D6) : l'exécution, les liquidités et la
 * position sont écrites dans <strong>la même transaction</strong>, sous verrou du portefeuille.
 * Deux ordres simultanés sur un même portefeuille passent donc l'un après l'autre : aucune double
 * dépense (SEC-04).
 */
public interface PortfolioLedger {

    /** Le portefeuille de ce propriétaire, sans verrou : pour vérifier un ordre avant de l'envoyer. */
    Optional<TradingAccount> account(UUID portfolioId, UUID ownerId);

    /**
     * Verrouille le portefeuille ({@code SELECT … FOR UPDATE}) jusqu'à la fin de la transaction en
     * cours, qui doit exister. Vide s'il n'appartient pas à ce propriétaire.
     */
    Optional<TradingAccount> lockForTrading(UUID portfolioId, UUID ownerId);

    /** Inscrit une exécution dans la transaction en cours, après {@link #lockForTrading}. */
    LedgerOutcome record(ExecutedTrade trade);
}
