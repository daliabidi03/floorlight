package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot.Holding;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderTicket;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.RebalancePlanner;
import tn.esprit.floorlight.trading.domain.RebalancePlanner.Line;
import tn.esprit.floorlight.trading.domain.RebalancePlanner.PlannedOrder;
import tn.esprit.floorlight.trading.domain.TimeInForce;

/**
 * Appliquer une proposition de rééquilibrage (IA-PRD-02, ADR-028 D12). Les quantités sont calculées
 * aux cours du moment, et chaque ordre suit le circuit normal : contrôle de risque, idempotence,
 * audit. Un ordre refusé n'arrête pas les autres : chacun a son résultat, montré à l'écran.
 */
@Service
public class RebalanceService {

    private static final BigDecimal MIN_WEIGHTS = new BigDecimal("0.99");
    private static final BigDecimal MAX_WEIGHTS = new BigDecimal("1.01");

    private final PortfolioHoldings holdings;
    private final InstrumentCatalogue catalogue;
    private final OrderService orders;

    public RebalanceService(PortfolioHoldings holdings, InstrumentCatalogue catalogue, OrderService orders) {
        this.holdings = holdings;
        this.catalogue = catalogue;
        this.orders = orders;
    }

    /** Le résultat d'un ordre : exécuté ou en attente, ou refusé avec sa raison. */
    public record RebalanceResult(PlannedOrder order, Optional<Order> placed, Optional<String> problem) {}

    public List<PlannedOrder> preview(OrderOwner owner, UUID portfolioId, Map<String, BigDecimal> targets) {
        HoldingsSnapshot snapshot = holdings.holdings(portfolioId, owner.id())
                .orElseThrow(() ->
                        new BusinessException(Kind.NOT_FOUND, "PORTFOLIO_NOT_FOUND", "Ce portefeuille n'existe pas."));
        checkTargets(snapshot, targets);
        return RebalancePlanner.plan(snapshot.holdings().stream()
                .map(holding -> line(holding, targets.get(holding.symbol())))
                .toList());
    }

    public List<RebalanceResult> apply(
            OrderOwner owner, UUID portfolioId, Map<String, BigDecimal> targets, UUID idempotencyKey) {
        List<RebalanceResult> results = new ArrayList<>();
        for (PlannedOrder planned : preview(owner, portfolioId, targets)) {
            results.add(place(owner, portfolioId, planned, idempotencyKey));
        }
        return List.copyOf(results);
    }

    private RebalanceResult place(OrderOwner owner, UUID portfolioId, PlannedOrder planned, UUID idempotencyKey) {
        OrderTicket ticket = new OrderTicket(
                planned.symbol(), planned.side(), OrderType.MARKET, planned.quantity(), null, null, TimeInForce.GTC);
        try {
            Order placed = orders.place(owner, portfolioId, ticket, keyOf(idempotencyKey, planned), Optional.empty());
            return new RebalanceResult(planned, Optional.of(placed), Optional.empty());
        } catch (BusinessException problem) {
            return new RebalanceResult(planned, Optional.empty(), Optional.of(problem.getMessage()));
        }
    }

    /** Une clé par ordre : renvoyer la demande ne passe aucun ordre deux fois (SEC-04). */
    private static UUID keyOf(UUID idempotencyKey, PlannedOrder planned) {
        String name = idempotencyKey + ":" + planned.symbol() + ":" + planned.side();
        return UUID.nameUUIDFromBytes(name.getBytes(StandardCharsets.UTF_8));
    }

    private Line line(Holding holding, BigDecimal targetWeight) {
        InstrumentTerms terms = catalogue
                .find(holding.symbol())
                .orElseThrow(() -> new BusinessException(
                        Kind.RULE_VIOLATION,
                        "INSTRUMENT_UNKNOWN",
                        "L'instrument " + holding.symbol() + " n'est plus au catalogue."));
        return new Line(holding.symbol(), holding.quantity(), holding.value(), targetWeight, terms.lotSize());
    }

    private static void checkTargets(HoldingsSnapshot snapshot, Map<String, BigDecimal> targets) {
        List<String> held = snapshot.holdings().stream().map(Holding::symbol).toList();
        BigDecimal total = targets.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        boolean isSameLines = held.size() == targets.size() && targets.keySet().containsAll(held);
        if (!isSameLines || total.compareTo(MIN_WEIGHTS) < 0 || total.compareTo(MAX_WEIGHTS) > 0) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "REBALANCE_OUTDATED",
                    "Le portefeuille a changé depuis cette proposition : demandez-en une nouvelle.");
        }
    }
}
