package tn.esprit.floorlight.trading.infrastructure;

import java.util.UUID;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.OrderUpdated;

/**
 * Prévient le propriétaire d'un ordre, en temps réel, après la validation de la transaction (TRD-03) :
 * {@code /user/queue/orders}. L'interface relit alors l'ordre, le portefeuille et ses positions.
 */
@Component
class StompOrderNotifier {

    static final String DESTINATION = "/queue/orders";

    private final SimpMessagingTemplate messaging;

    StompOrderNotifier(SimpMessagingTemplate messaging) {
        this.messaging = messaging;
    }

    /** Message envoyé : de quoi savoir quoi relire, sans montant. */
    record OrderUpdateMessage(UUID orderId, UUID portfolioId, String symbol, OrderStatus status) {}

    @TransactionalEventListener(fallbackExecution = true)
    void onOrderUpdated(OrderUpdated update) {
        messaging.convertAndSendToUser(
                update.ownerId().toString(),
                DESTINATION,
                new OrderUpdateMessage(update.orderId(), update.portfolioId(), update.symbol(), update.status()));
    }
}
