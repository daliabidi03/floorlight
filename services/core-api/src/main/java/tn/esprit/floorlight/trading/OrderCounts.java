package tn.esprit.floorlight.trading;

import java.util.Collection;
import java.util.Map;
import java.util.UUID;

/** API du module « Trading » pour l'Arène (EXT-155) : les ordres exécutés de chaque portefeuille. */
public interface OrderCounts {

    /** Par portefeuille donné, ses ordres au moins en partie exécutés ; absent : aucun. */
    Map<UUID, Long> executedOrders(Collection<UUID> portfolioIds);
}
