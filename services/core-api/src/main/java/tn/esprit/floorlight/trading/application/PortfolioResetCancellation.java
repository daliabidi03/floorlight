package tn.esprit.floorlight.trading.application;

import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.portfolio.PortfolioReset;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.trading.domain.OrderUpdated;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.Protections;

/**
 * Réinitialisation d'un portefeuille (ADR-012 D7) : ses ordres actifs sont annulés et ses
 * protections retirées, dans la même transaction que la réinitialisation.
 */
@Component
class PortfolioResetCancellation {

    private final Orders orders;
    private final Protections protections;
    private final ApplicationEventPublisher events;

    PortfolioResetCancellation(Orders orders, Protections protections, ApplicationEventPublisher events) {
        this.orders = orders;
        this.protections = protections;
        this.events = events;
    }

    @EventListener
    void onReset(PortfolioReset reset) {
        for (Protection protection : protections.findLiveByPortfolio(reset.portfolioId())) {
            protection.cancel("Retirée par la réinitialisation du portefeuille.", reset.at());
            protections.save(protection);
        }
        for (UUID orderId : orders.findActiveIdsByPortfolio(reset.portfolioId())) {
            orders.findById(orderId).ifPresent(order -> {
                order.cancel("PORTFOLIO_RESET", "Annulé par la réinitialisation du portefeuille.", reset.at());
                orders.save(order);
                events.publishEvent(new AuditableAction(
                        reset.ownerId(),
                        Set.of(),
                        AuditAction.ORDER_CANCELLED,
                        OrderExecution.ORDER_TARGET,
                        order.id().toString(),
                        Map.of("symbol", order.symbol(), "reason", "PORTFOLIO_RESET")));
                events.publishEvent(new OrderUpdated(
                        order.ownerId(), order.id(), order.portfolioId(), order.symbol(), order.status()));
            });
        }
    }
}
