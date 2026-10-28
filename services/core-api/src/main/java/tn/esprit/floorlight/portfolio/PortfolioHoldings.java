package tn.esprit.floorlight.portfolio;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour le risque (RSK-02) : la composition d'un portefeuille, chaque
 * position à sa valeur du moment, comme l'écran du portefeuille la montre (F-TRD-02).
 */
public interface PortfolioHoldings {

    /** La composition de ce portefeuille, vide s'il n'appartient pas à ce propriétaire. */
    Optional<HoldingsSnapshot> holdings(UUID portfolioId, UUID ownerId);

    /** Les portefeuilles qui ont au moins une position ouverte : ceux que l'évolution des cours concerne. */
    List<OwnedPortfolio> withOpenPositions();
}
