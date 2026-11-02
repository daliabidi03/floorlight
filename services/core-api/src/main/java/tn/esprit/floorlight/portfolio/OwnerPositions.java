package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * API du module « Portefeuilles » pour l'Académie (FOR-03) : les portefeuilles d'un propriétaire et
 * leurs positions ouvertes, pour corriger les exercices faits dans le simulateur. Lecture seule.
 */
public interface OwnerPositions {

    List<UUID> portfolioIdsOf(UUID ownerId);

    List<OpenPosition> openPositionsOf(UUID ownerId);

    /** Une position ouverte : sa classe d'actifs, sa quantité et son prix moyen d'achat. */
    record OpenPosition(
            UUID portfolioId, String symbol, String assetClass, BigDecimal quantity, BigDecimal averagePrice) {}
}
