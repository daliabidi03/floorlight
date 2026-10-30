package tn.esprit.floorlight.trading;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;

/** API du module « Trading » pour l'administration (ADM-09) : l'activité de chaque client. */
public interface OrderActivity {

    /** Par propriétaire d'au moins un ordre : ses ordres depuis {@code since}, et son dernier ordre. */
    Map<UUID, Activity> byOwner(Instant since);

    record Activity(long recentOrders, Instant lastOrderAt) {}
}
