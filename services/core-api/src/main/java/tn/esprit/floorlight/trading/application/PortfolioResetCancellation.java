package tn.esprit.floorlight.trading.application;

import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.portfolio.PortfolioReset;
import tn.esprit.floorlight.portfolio.PortfolioRetired;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.trading.domain.OrderUpdated;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.Protections;

/**
 * Réinitialisation d'un portefeuille (ADR-012 D7), ou retrait d'un portefeuille d'exemple (ADR-107
 * D4) : ses ordres actifs sont annulés et ses protections retirées, dans la même transaction.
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
        cancelAll(
                reset.portfolioId(),
                reset.ownerId(),
                reset.at(),
                "PORTFOLIO_RESET",
                "Retirée par la réinitialisation du portefeuille.",
                "Annulé par la réinitialisation du portefeuille.");
    }

    @EventListener
    void onRetired(PortfolioRetired retired) {
        cancelAll(
                retired.portfolioId(),
                retired.ownerId(),
                retired.at(),
                "PORTFOLIO_RETIRED",
                "Retirée avec le portefeuille d'exemple.",
                "Annulé : le portefeuille d'exemple est retiré.");
    }

    private void cancelAll(
            UUID portfolioId, UUID ownerId, Instant at, String reason, String protectionDetail, String orderDetail) {
        for (Protection protection : protections.findLiveByPortfolio(portfolioId)) {
            protection.cancel(protectionDetail, at);
            protections.save(protection);
        }
        for (UUID orderId : orders.findActiveIdsByPortfolio(portfolioId)) {
            orders.findById(orderId).ifPresent(order -> {
                order.cancel(reason, orderDetail, at);
                orders.save(order);
                events.publishEvent(new AuditableAction(
                        ownerId,
                        Set.of(),
                        AuditAction.ORDER_CANCELLED,
                        OrderExecution.ORDER_TARGET,
                        order.id().toString(),
                        Map.of("symbol", order.symbol(), "reason", reason)));
                events.publishEvent(new OrderUpdated(
                        order.ownerId(), order.id(), order.portfolioId(), order.symbol(), order.status()));
            });
        }
    }
}
