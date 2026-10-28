package tn.esprit.floorlight.support;

import java.util.Queue;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedQueue;
import org.springframework.transaction.event.TransactionalEventListener;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.OrderUpdated;

/**
 * Enregistre les avis « ordre mis à jour » au même moment que l'envoi WebSocket au propriétaire
 * (après la validation de la transaction), quel que soit le fil qui a exécuté l'ordre : un test peut
 * ainsi prouver qu'une exécution automatique est bien annoncée en temps réel (TRD-03).
 */
public class RecordingOrderUpdates {

    private final Queue<OrderUpdated> updates = new ConcurrentLinkedQueue<>();

    @TransactionalEventListener(fallbackExecution = true)
    void onOrderUpdated(OrderUpdated update) {
        updates.add(update);
    }

    public long announcementsOf(UUID orderId) {
        return updates.stream()
                .filter(update -> update.orderId().equals(orderId))
                .count();
    }

    public boolean hasAnnounced(UUID orderId, OrderStatus status) {
        return updates.stream().anyMatch(update -> update.orderId().equals(orderId) && update.status() == status);
    }
}
