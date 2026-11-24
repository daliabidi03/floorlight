package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.trading.OrderNotice;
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
 *       ordres (modèle d'exécution, transaction verrouillée) ; la protection est marquée déclenchée
 *       dans la transaction qui enregistre la vente, jamais l'une sans l'autre.
 * </ol>
 *
 * Une position déjà fermée (vendue à la main) retire sa protection.
 */
@Component
class ProtectionTrigger {

    private final Protections protections;
    private final PortfolioLedger ledger;
    private final OrderService orders;
    private final TransactionTemplate transaction;
    private final ApplicationEventPublisher events;
    private final Clock clock;

    ProtectionTrigger(
            Protections protections,
            PortfolioLedger ledger,
            OrderService orders,
            TransactionTemplate transaction,
            ApplicationEventPublisher events,
            Clock clock) {
        this.protections = protections;
        this.ledger = ledger;
        this.orders = orders;
        this.transaction = transaction;
        this.events = events;
        this.clock = clock;
    }

    /** Ce que le nouveau cours déclenche ; l'ordre de vente part en dehors de cette transaction. */
    record Decision(Protection protection, OrderSource trigger, BigDecimal heldQuantity) {}

    /**
     * Un prix d'un autre mode que celui de la protection (ADR-107 D2) ne la juge pas : ni seuil, ni
     * plus haut du stop suiveur. Elle reprend au retour de son mode.
     */
    void evaluate(UUID protectionId, LatestPrice latest) {
        BigDecimal price = latest.price();
        Optional<Decision> decision = transaction.execute(status -> observe(protectionId, latest.mode(), price));
        if (decision == null || decision.isEmpty()) {
            return;
        }
        Decision triggered = decision.get();
        orders.sellForProtection(triggered.protection(), triggered.heldQuantity(), triggered.trigger(), price);
    }

    private Optional<Decision> observe(UUID protectionId, PriceMode mode, BigDecimal price) {
        Optional<Protection> found = protections
                .findById(protectionId)
                .filter(protection -> protection.status() == ProtectionStatus.ACTIVE)
                .filter(protection -> protection.requiredPriceMode() == mode);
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
        // Dans la transaction du déclenchement : le propriétaire en est prévenu (EXT-53)
        trigger.ifPresent(source -> events.publishEvent(new OrderNotice(
                protection.ownerId(),
                protection.portfolioId(),
                protection.symbol(),
                OrderNotice.Kind.STOP_TRIGGERED,
                false,
                held,
                price,
                null,
                source.name(),
                now)));
        return trigger.map(source -> new Decision(protection, source, held));
    }
}
