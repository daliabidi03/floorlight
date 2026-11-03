package tn.esprit.floorlight.trading.application;

import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.trading.OwnerTrading;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionLevels;
import tn.esprit.floorlight.trading.domain.Protections;

/**
 * Ordres et protections de portefeuilles donnés, pour les exercices de l'Académie (FOR-03) et les
 * défis de l'Arène (FOR-06).
 */
@Component
class OwnerTradingService implements OwnerTrading {

    private final Orders orders;
    private final Protections protections;

    OwnerTradingService(Orders orders, Protections protections) {
        this.orders = orders;
        this.protections = protections;
    }

    @Override
    @Transactional(readOnly = true)
    public List<OrderSummary> ordersOf(List<UUID> portfolioIds) {
        return portfolioIds.stream()
                .flatMap(portfolioId -> orders.findByPortfolio(portfolioId).stream())
                .map(OwnerTradingService::summaryOf)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProtectionSummary> liveProtectionsOf(List<UUID> portfolioIds) {
        return portfolioIds.stream()
                .flatMap(portfolioId -> protections.findLiveByPortfolio(portfolioId).stream())
                .map(OwnerTradingService::summaryOf)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProtectionRecord> protectionsSetOf(List<UUID> portfolioIds) {
        return portfolioIds.stream()
                .flatMap(portfolioId -> protections.findByPortfolio(portfolioId).stream())
                .map(OwnerTradingService::recordOf)
                .toList();
    }

    private static OrderSummary summaryOf(Order order) {
        return new OrderSummary(
                order.portfolioId(),
                order.symbol(),
                order.side().name(),
                order.type().name(),
                order.status().name(),
                order.quantity(),
                order.filledQuantity(),
                order.limitPrice().orElse(null),
                order.status().isActive() ? order.statusReason().orElse(null) : null,
                order.createdAt(),
                order.updatedAt());
    }

    private static ProtectionRecord recordOf(Protection protection) {
        ProtectionLevels levels = protection.levels();
        boolean wasStopTriggered = protection
                .triggeredBy()
                .filter(source -> source == OrderSource.STOP_LOSS || source == OrderSource.TRAILING_STOP)
                .isPresent();
        boolean hasStop = levels.stopLossPrice() != null || levels.trailingPercent() != null || wasStopTriggered;
        return new ProtectionRecord(protection.portfolioId(), protection.symbol(), hasStop, protection.createdAt());
    }

    private static ProtectionSummary summaryOf(Protection protection) {
        return new ProtectionSummary(
                protection.portfolioId(),
                protection.symbol(),
                protection.levels().stopLossPrice(),
                protection.levels().takeProfitPrice(),
                protection.levels().trailingPercent());
    }
}
