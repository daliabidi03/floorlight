package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.time.Clock;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Lazy;
import org.springframework.context.event.EventListener;
import org.springframework.core.task.TaskExecutor;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.market.PriceChanged;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.trading.DayOrderExpiry;
import tn.esprit.floorlight.trading.domain.ExecutionModel.ExecutionModelUnavailable;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.Protections;

/**
 * Ordres en attente et protections évalués à chaque prix reçu (TRD-03, RSK-03) : limite, stop,
 * place fermée qui ouvre, reste d'une exécution partielle ; stop-loss, take-profit, stop suiveur.
 *
 * <ul>
 *   <li>seuls les instruments qui ont un ordre actif sont suivis ;
 *   <li>l'évaluation se fait sur un fil à part, jamais sur celui qui reçoit les prix ; les prix
 *       reçus pendant qu'une évaluation attend son tour n'en ajoutent pas une autre ;
 *   <li>toutes les 30 secondes, les ordres « jour » dont la séance est finie expirent.
 * </ul>
 */
@Component
class PendingOrders implements DayOrderExpiry {

    private static final Logger LOGGER = LoggerFactory.getLogger(PendingOrders.class);

    private final Orders orders;
    private final OrderExecution execution;
    private final Protections protections;
    private final ProtectionTrigger protectionTrigger;
    private final LatestPrices latestPrices;
    private final TaskExecutor executor;
    private final Clock clock;
    private final Set<String> watchedSymbols = ConcurrentHashMap.newKeySet();
    private final Set<String> queuedSymbols = ConcurrentHashMap.newKeySet();

    PendingOrders(
            Orders orders,
            OrderExecution execution,
            Protections protections,
            @Lazy ProtectionTrigger protectionTrigger,
            LatestPrices latestPrices,
            @Qualifier("pendingOrdersExecutor") TaskExecutor executor,
            Clock clock) {
        this.orders = orders;
        this.execution = execution;
        this.protections = protections;
        this.protectionTrigger = protectionTrigger;
        this.latestPrices = latestPrices;
        this.executor = executor;
        this.clock = clock;
    }

    @EventListener(ApplicationReadyEvent.class)
    void watchActiveOrders() {
        watchedSymbols.addAll(orders.findActiveSymbols());
        watchedSymbols.addAll(protections.findActiveSymbols());
    }

    /** Un instrument qui a désormais une protection active : ses cours sont surveillés. */
    void watchSymbol(String symbol) {
        watchedSymbols.add(symbol);
    }

    void watch(Order order) {
        if (order.isActive()) {
            watchedSymbols.add(order.symbol());
        }
    }

    @EventListener
    void onPrice(PriceChanged event) {
        if (watchedSymbols.contains(event.symbol())) {
            evaluateSoon(event.symbol());
        }
    }

    /** Une seule évaluation en file par instrument : les prix reçus entre-temps n'en ajoutent pas. */
    void evaluateSoon(String symbol) {
        if (queuedSymbols.add(symbol)) {
            executor.execute(() -> evaluate(symbol));
        }
    }

    private void evaluate(String symbol) {
        queuedSymbols.remove(symbol);
        List<UUID> active = orders.findActiveIdsBySymbol(symbol);
        List<UUID> protecting = protections.findActiveIdsBySymbol(symbol);
        if (active.isEmpty() && protecting.isEmpty()) {
            watchedSymbols.remove(symbol);
            return;
        }
        for (UUID orderId : active) {
            try {
                execution.retry(orderId);
            } catch (ExecutionModelUnavailable unavailable) {
                LOGGER.atWarn()
                        .addKeyValue("symbol", symbol)
                        .log("Service d'exécution indisponible : ordres réévalués au prochain prix");
                return;
            } catch (ObjectOptimisticLockingFailureException changedMeanwhile) {
                LOGGER.atInfo()
                        .addKeyValue("orderId", orderId)
                        .log("Ordre modifié pendant son évaluation : réévalué au prochain prix");
            }
        }
        Optional<BigDecimal> price = latestPrices.latest(symbol).map(LatestPrice::price);
        if (price.isEmpty()) {
            return;
        }
        for (UUID protectionId : protecting) {
            try {
                protectionTrigger.evaluate(protectionId, price.get());
            } catch (BusinessException refused) {
                LOGGER.atWarn()
                        .addKeyValue("protectionId", protectionId)
                        .addKeyValue("code", refused.code())
                        .log("Vente d'une protection refusée : réessayée au prochain prix");
            } catch (ObjectOptimisticLockingFailureException changedMeanwhile) {
                LOGGER.atInfo()
                        .addKeyValue("protectionId", protectionId)
                        .log("Protection modifiée pendant son évaluation : réévaluée au prochain prix");
            }
        }
    }

    @Override
    @Scheduled(fixedDelayString = "${floorlight.trading.expiry-check:30s}")
    public void expireEndedDayOrders() {
        for (UUID orderId : orders.findActiveIdsExpiredAt(clock.instant())) {
            execution.expire(orderId);
        }
        watchedSymbols.addAll(orders.findActiveSymbols());
        watchedSymbols.addAll(protections.findActiveSymbols());
    }
}
