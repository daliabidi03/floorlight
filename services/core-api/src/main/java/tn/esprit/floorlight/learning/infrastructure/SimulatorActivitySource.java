package tn.esprit.floorlight.learning.infrastructure;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.learning.domain.LearnerActivity;
import tn.esprit.floorlight.learning.domain.LearnerActivity.OrderFact;
import tn.esprit.floorlight.learning.domain.LearnerActivity.PositionFact;
import tn.esprit.floorlight.learning.domain.LearnerActivity.ProtectionFact;
import tn.esprit.floorlight.learning.domain.LearnerActivitySource;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.portfolio.OwnerPositions;
import tn.esprit.floorlight.trading.OwnerTrading;

/**
 * Ce que l'élève a fait dans le simulateur, lu par les API des modules « Portefeuilles », « Trading »
 * et « Marché » (ADR-023 D11) : l'Académie ne lit jamais leurs tables.
 */
@Component
class SimulatorActivitySource implements LearnerActivitySource {

    private final OwnerPositions positions;
    private final OwnerTrading trading;
    private final LatestPrices prices;

    SimulatorActivitySource(OwnerPositions positions, OwnerTrading trading, LatestPrices prices) {
        this.positions = positions;
        this.trading = trading;
        this.prices = prices;
    }

    @Override
    public LearnerActivity activityOf(UUID userId) {
        List<UUID> portfolioIds = positions.portfolioIdsOf(userId);
        List<OrderFact> orders = trading.ordersOf(portfolioIds).stream()
                .map(order -> new OrderFact(
                        order.portfolioId(),
                        order.symbol(),
                        order.side(),
                        order.type(),
                        order.status(),
                        order.quantity(),
                        order.filledQuantity(),
                        order.limitPrice(),
                        order.waitReason(),
                        order.createdAt()))
                .toList();
        List<ProtectionFact> protections = trading.liveProtectionsOf(portfolioIds).stream()
                .map(protection -> new ProtectionFact(
                        protection.portfolioId(),
                        protection.symbol(),
                        protection.stopLossPrice(),
                        protection.takeProfitPrice(),
                        protection.trailingPercent()))
                .toList();
        List<PositionFact> open = positions.openPositionsOf(userId).stream()
                .map(position -> new PositionFact(
                        position.portfolioId(),
                        position.symbol(),
                        position.assetClass(),
                        position.quantity(),
                        position.averagePrice()))
                .toList();
        Map<String, BigDecimal> lastPrices = Stream.concat(
                        orders.stream().map(OrderFact::symbol), open.stream().map(PositionFact::symbol))
                .distinct()
                .flatMap(symbol -> prices.latest(symbol).stream())
                .collect(Collectors.toMap(LatestPrice::symbol, LatestPrice::price));
        return new LearnerActivity(orders, protections, open, lastPrices);
    }
}
