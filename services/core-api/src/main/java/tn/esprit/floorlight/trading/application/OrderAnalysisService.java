package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.Executions;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderResult;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.Orders;

/** L'analyse d'un ordre (EXT-76) : raison, résultat et position, pour son seul propriétaire. */
@Service
public class OrderAnalysisService {

    private final Orders orders;
    private final Executions executions;
    private final PortfolioHoldings holdings;
    private final LatestPrices latestPrices;

    public OrderAnalysisService(
            Orders orders, Executions executions, PortfolioHoldings holdings, LatestPrices latestPrices) {
        this.orders = orders;
        this.executions = executions;
        this.holdings = holdings;
        this.latestPrices = latestPrices;
    }

    @Transactional(readOnly = true)
    public OrderAnalysis analyse(OrderOwner owner, UUID orderId) {
        Order order = orders.findById(orderId)
                .filter(found -> found.ownerId().equals(owner.id()))
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "ORDER_NOT_FOUND",
                        "Aucun de vos ordres ne porte l'identifiant " + orderId + "."));
        Instant since = holdings.holdings(order.portfolioId(), owner.id())
                .flatMap(HoldingsSnapshot::resetAt)
                .orElse(Instant.EPOCH);
        // Une réinitialisation ouvre une autre partie : ses positions repartent de zéro
        List<Execution> position = executions.findByPortfolioAndSymbol(order.portfolioId(), order.symbol()).stream()
                .filter(execution -> !execution.executedAt().isBefore(since))
                .toList();
        Optional<BigDecimal> lastPrice = latestPrices.latest(order.symbol()).map(LatestPrice::price);
        OrderResult result = OrderResult.of(order.id(), order.side(), position, lastPrice);
        Optional<String> written = order.note();
        return new OrderAnalysis(
                order,
                written.or(() -> automaticReason(order.source())),
                written.isPresent(),
                result,
                position,
                lastPrice);
    }

    /** La règle qui a passé un ordre automatique, dite en une phrase. */
    static Optional<String> automaticReason(OrderSource source) {
        return switch (source) {
            case STOP_LOSS ->
                Optional.of("Stop-loss : vente automatique quand le cours a touché le seuil fixé sous le prix.");
            case TAKE_PROFIT ->
                Optional.of("Take-profit : vente automatique quand le cours a touché le seuil fixé au-dessus du prix.");
            case TRAILING_STOP ->
                Optional.of(
                        "Stop suiveur : vente automatique quand le cours a reculé de la distance choisie depuis son plus haut.");
            case STRATEGY ->
                Optional.of("Stratégie en direct : l'ordre suit la décision de la stratégie à la clôture.");
            case MANUAL -> Optional.empty();
        };
    }
}
