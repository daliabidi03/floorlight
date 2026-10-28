package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionStatus;
import tn.esprit.floorlight.trading.domain.Protections;

/**
 * Déclenchement des protections (RSK-03, TRD-03), à chaque cours reçu :
 *
 * <ol>
 *   <li>le plus haut du stop suiveur est mis à jour, les seuils comparés au cours ;
 *   <li>un seuil franchi : ordre de vente au marché de toute la position, par le chemin normal des
 *       ordres (modèle d'exécution, transaction verrouillée) ;
 *   <li>la protection est marquée déclenchée, avec l'ordre qui a vendu.
 * </ol>
 *
 * Une position déjà fermée (vendue à la main) retire sa protection.
 */
@Component
class ProtectionTrigger {

    private final Protections protections;
    private final PortfolioLedger ledger;
    private final OrderService orders;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;
    private final Clock clock;

    ProtectionTrigger(
            Protections protections,
            PortfolioLedger ledger,
            OrderService orders,
            ApplicationEventPublisher events,
            TransactionTemplate transaction,
            Clock clock) {
        this.protections = protections;
        this.ledger = ledger;
        this.orders = orders;
        this.events = events;
        this.transaction = transaction;
        this.clock = clock;
    }

    /** Ce que le nouveau cours déclenche ; l'ordre de vente part en dehors de cette transaction. */
    record Decision(Protection protection, OrderSource trigger, BigDecimal heldQuantity) {}

    void evaluate(UUID protectionId, BigDecimal price) {
        Optional<Decision> decision = transaction.execute(status -> observe(protectionId, price));
        if (decision == null || decision.isEmpty()) {
            return;
        }
        Decision triggered = decision.get();
        Order sale = orders.sellForProtection(triggered.protection(), triggered.heldQuantity(), triggered.trigger());
        transaction.executeWithoutResult(status -> protections
                .findById(protectionId)
                .filter(protection -> protection.status() == ProtectionStatus.ACTIVE)
                .ifPresent(protection -> {
                    protection.markTriggered(triggered.trigger(), price, sale.id(), clock.instant());
                    protections.save(protection);
                    events.publishEvent(new AuditableAction(
                            protection.ownerId(),
                            Set.of(),
                            AuditAction.PROTECTION_TRIGGERED,
                            ProtectionService.PROTECTION_TARGET,
                            protection.id().toString(),
                            Map.of(
                                    "symbol", protection.symbol(),
                                    "trigger", triggered.trigger().name(),
                                    "price", price.toPlainString(),
                                    "orderId", sale.id().toString())));
                }));
    }

    private Optional<Decision> observe(UUID protectionId, BigDecimal price) {
        Optional<Protection> found =
                protections.findById(protectionId).filter(protection -> protection.status() == ProtectionStatus.ACTIVE);
        if (found.isEmpty()) {
            return Optional.empty();
        }
        Protection protection = found.get();
        Instant now = clock.instant();
        BigDecimal held = ledger.account(protection.portfolioId(), protection.ownerId())
                .map(account -> account.heldQuantity(protection.symbol()))
                .orElse(BigDecimal.ZERO);
        if (held.signum() <= 0) {
            protection.cancel("La position est fermée.", now);
            protections.save(protection);
            return Optional.empty();
        }
        Optional<OrderSource> trigger = protection.observe(price, now);
        protections.save(protection);
        return trigger.map(source -> new Decision(protection, source, held));
    }
}
