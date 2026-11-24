package tn.esprit.floorlight.trading.application;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.market.EngineMode;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.portfolio.ExecutedTrade;
import tn.esprit.floorlight.portfolio.LedgerOutcome;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.portfolio.TradeSide;
import tn.esprit.floorlight.portfolio.TradingAccount;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.trading.OrderNotice;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.ExecutionModel;
import tn.esprit.floorlight.trading.domain.ExecutionQuery;
import tn.esprit.floorlight.trading.domain.Executions;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderStatus;
import tn.esprit.floorlight.trading.domain.OrderUpdated;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionLevels;
import tn.esprit.floorlight.trading.domain.ProtectionStatus;
import tn.esprit.floorlight.trading.domain.Protections;
import tn.esprit.floorlight.trading.domain.SimulatedFill;
import tn.esprit.floorlight.trading.domain.SimulationOutcome;

/**
 * Exécution d'un ordre (TRD-02, ADR-002 D6) en deux temps :
 *
 * <ol>
 *   <li>le modèle d'exécution calcule, sans rien enregistrer (appel à market-engine, hors transaction) ;
 *   <li>une seule transaction, sous verrou du portefeuille : ligne de l'exécution, liquidités,
 *       position, journal et ordre. Deux ordres simultanés sur un même portefeuille passent l'un
 *       après l'autre et le second voit les liquidités laissées par le premier (SEC-04).
 * </ol>
 */
@Component
class OrderExecution {

    static final String ORDER_TARGET = "ORDER";

    /** Le déclencheur d'un ordre stop ou stop-limite, dans un avis (les protections ont le leur). */
    private static final String STOP_ORDER_TRIGGER = "STOP";

    private final Orders orders;
    private final Executions executions;
    private final PortfolioLedger ledger;
    private final InstrumentCatalogue catalogue;
    private final LatestPrices latestPrices;
    private final ExchangeRates exchangeRates;
    private final ExecutionModel model;
    private final Protections protections;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;
    private final Clock clock;
    private final EngineMode engineMode;

    OrderExecution(
            Orders orders,
            Executions executions,
            PortfolioLedger ledger,
            InstrumentCatalogue catalogue,
            LatestPrices latestPrices,
            ExchangeRates exchangeRates,
            ExecutionModel model,
            Protections protections,
            ApplicationEventPublisher events,
            TransactionTemplate transaction,
            Clock clock,
            EngineMode engineMode) {
        this.orders = orders;
        this.executions = executions;
        this.ledger = ledger;
        this.catalogue = catalogue;
        this.latestPrices = latestPrices;
        this.exchangeRates = exchangeRates;
        this.model = model;
        this.protections = protections;
        this.events = events;
        this.transaction = transaction;
        this.clock = clock;
        this.engineMode = engineMode;
    }

    /**
     * Nouvel ordre : enregistré avec ce que le modèle a calculé, dans une seule transaction. Une
     * protection posée avec un achat remplace celle de l'instrument et attend l'exécution (RSK-03).
     */
    Order recordNew(
            Order order,
            InstrumentTerms terms,
            LatestPrice price,
            SimulationOutcome outcome,
            Set<String> roles,
            Optional<ProtectionLevels> protection,
            Optional<ProtectionSale> protectionSale) {
        return transaction.execute(status -> {
            TradingAccount account = lock(order);
            Order saved = orders.save(order);
            audit(saved, roles, AuditAction.ORDER_PLACED, placementDetails(saved));
            protection.ifPresent(levels -> attachProtection(saved, levels));
            protectionSale.ifPresent(sale -> markTriggered(saved, sale));
            return apply(saved, account, terms, price, outcome, roles);
        });
    }

    /** La protection qui lance cette vente est déclenchée dans la même transaction (RSK-03). */
    private void markTriggered(Order sale, ProtectionSale trigger) {
        protections
                .findById(trigger.protectionId())
                .filter(protection -> protection.status() == ProtectionStatus.ACTIVE)
                .ifPresent(protection -> {
                    protection.markTriggered(sale.source(), trigger.triggerPrice(), sale.id(), clock.instant());
                    protections.save(protection);
                    events.publishEvent(new AuditableAction(
                            protection.ownerId(),
                            Set.of(),
                            AuditAction.PROTECTION_TRIGGERED,
                            ProtectionService.PROTECTION_TARGET,
                            protection.id().toString(),
                            Map.of(
                                    "symbol", protection.symbol(),
                                    "trigger", sale.source().name(),
                                    "price", trigger.triggerPrice().toPlainString(),
                                    "orderId", sale.id().toString())));
                });
    }

    private void attachProtection(Order order, ProtectionLevels levels) {
        Instant now = clock.instant();
        protections.findLive(order.portfolioId(), order.symbol()).ifPresent(previous -> {
            previous.cancel("Remplacée par la protection d'un nouvel ordre d'achat.", now);
            // Écrite avant la nouvelle : Hibernate écrirait sinon l'insertion avant la mise à jour
            protections.saveAndFlush(previous);
        });
        Protection protection = Protection.withOrder(
                UUID.randomUUID(), order.portfolioId(), order.ownerId(), order.symbol(), levels, order.id(), now);
        protection.recordPriceMode(order.requiredPriceMode());
        protections.save(protection);
    }

    /**
     * Un ordre d'achat terminé sans aucune exécution (annulé, refusé, expiré) : sa protection en
     * attente n'a plus de position à protéger.
     */
    void endWaitingProtections(Order order, Instant now) {
        if (order.filledQuantity().signum() == 0) {
            for (Protection waiting : protections.findWaitingForOrder(order.id())) {
                waiting.cancel("L'ordre d'achat n'a pas été exécuté.", now);
                protections.save(waiting);
            }
        }
    }

    /** Un ordre actif, de nouveau face au marché (nouveau prix reçu, ou ordre modifié). */
    void retry(UUID orderId) {
        Optional<Order> found = orders.findById(orderId).filter(Order::isActive);
        if (found.isEmpty()) {
            return;
        }
        Order order = found.get();
        Instant now = clock.instant();
        if (order.hasExpiredAt(now)) {
            expire(orderId);
            return;
        }
        Optional<InstrumentTerms> terms = catalogue.find(order.symbol());
        Optional<LatestPrice> price = latestPrices.latest(order.symbol());
        if (terms.isEmpty() || price.isEmpty()) {
            return;
        }
        if (price.get().mode() != order.requiredPriceMode()) {
            // Déjà suspendu pour ce mode : rien à écrire, aucun verrou à chaque prix du rejeu
            String detail = WaitingReasons.marketModeChanged(
                    order.requiredPriceMode(), price.get().mode());
            if (!order.statusDetail().filter(detail::equals).isPresent()) {
                suspendForMode(orderId, price.get().mode());
            }
            return;
        }
        if (order.keepsWaitingAt(price.get().price())) {
            return;
        }
        SimulationOutcome outcome = model.simulate(ExecutionQuery.of(
                order.ticket(),
                order.remainingQuantity(),
                order.isStopTriggered(),
                price.get().price()));
        transaction.executeWithoutResult(status -> {
            TradingAccount account = lock(order);
            // Relu sous verrou : une annulation ou une autre exécution a pu passer entre-temps
            orders.findById(orderId)
                    .filter(Order::isActive)
                    .filter(current -> current.remainingQuantity().compareTo(order.remainingQuantity()) == 0)
                    .ifPresent(current -> apply(current, account, terms.get(), price.get(), outcome, Set.of()));
        });
    }

    /**
     * Le prix reçu vient d'un autre mode que celui de l'ordre (ADR-107 D2) : l'ordre n'est jamais
     * exécuté à ce prix ; il attend, et son propriétaire en est prévenu une fois, au changement.
     */
    private void suspendForMode(UUID orderId, PriceMode current) {
        transaction.executeWithoutResult(status -> orders.findById(orderId)
                .filter(Order::isActive)
                .ifPresent(order -> {
                    lock(order);
                    boolean isChanged = order.waitFor(
                            WaitingReasons.MARKET_MODE_CHANGED,
                            WaitingReasons.marketModeChanged(order.requiredPriceMode(), current),
                            order.isStopTriggered(),
                            clock.instant());
                    if (isChanged) {
                        finish(order);
                        events.publishEvent(new OrderNotice(
                                order.ownerId(),
                                order.portfolioId(),
                                order.symbol(),
                                OrderNotice.Kind.SUSPENDED,
                                order.side() == OrderSide.BUY,
                                order.remainingQuantity(),
                                null,
                                null,
                                order.statusDetail().orElse(null),
                                clock.instant()));
                    }
                }));
    }

    /** Ordre « jour » dont la séance est terminée (ADR-012 D4). */
    void expire(UUID orderId) {
        orders.findById(orderId)
                .filter(Order::isActive)
                .ifPresent(order -> transaction.executeWithoutResult(status -> {
                    lock(order);
                    // Relu sous verrou : une annulation, une exécution ou un autre tour d'expiration
                    // a pu passer pendant l'attente du portefeuille
                    orders.findById(orderId).filter(Order::isActive).ifPresent(this::expireNow);
                }));
    }

    private void expireNow(Order order) {
        order.expire(clock.instant());
        endWaitingProtections(order, clock.instant());
        orders.save(order);
        audit(order, Set.of(), AuditAction.ORDER_EXPIRED, Map.of("symbol", order.symbol()));
        notifyOwner(order);
    }

    /** Le résultat face au marché, puis ce qu'il faut en dire au propriétaire (EXT-53). */
    private Order apply(
            Order order,
            TradingAccount account,
            InstrumentTerms terms,
            LatestPrice price,
            SimulationOutcome outcome,
            Set<String> roles) {
        boolean wasStopTriggered = order.isStopTriggered();
        Order result = applyOutcome(order, account, terms, price, outcome, roles);
        noticesOf(result, wasStopTriggered, terms).forEach(events::publishEvent);
        return result;
    }

    /**
     * Exécuté en entier, rejeté, ou seuil d'un ordre stop tout juste atteint. Une exécution partielle ne
     * dit rien : l'ordre continue.
     */
    private List<OrderNotice> noticesOf(Order order, boolean wasStopTriggered, InstrumentTerms terms) {
        Instant now = clock.instant();
        boolean isBuy = order.side() == OrderSide.BUY;
        List<OrderNotice> notices = new ArrayList<>();
        if (!wasStopTriggered && order.isStopTriggered()) {
            notices.add(new OrderNotice(
                    order.ownerId(),
                    order.portfolioId(),
                    order.symbol(),
                    OrderNotice.Kind.STOP_TRIGGERED,
                    isBuy,
                    order.quantity(),
                    order.stopPrice().orElse(null),
                    terms.currency(),
                    STOP_ORDER_TRIGGER,
                    now));
        }
        if (order.status() == OrderStatus.FILLED) {
            notices.add(new OrderNotice(
                    order.ownerId(),
                    order.portfolioId(),
                    order.symbol(),
                    OrderNotice.Kind.EXECUTED,
                    isBuy,
                    order.filledQuantity(),
                    order.averageFillPrice().orElse(null),
                    terms.currency(),
                    null,
                    now));
        } else if (order.status() == OrderStatus.REJECTED) {
            notices.add(new OrderNotice(
                    order.ownerId(),
                    order.portfolioId(),
                    order.symbol(),
                    OrderNotice.Kind.REJECTED,
                    isBuy,
                    order.quantity(),
                    null,
                    null,
                    order.statusDetail().orElse(null),
                    now));
        }
        return notices;
    }

    private Order applyOutcome(
            Order order,
            TradingAccount account,
            InstrumentTerms terms,
            LatestPrice price,
            SimulationOutcome outcome,
            Set<String> roles) {
        Instant now = clock.instant();
        if (outcome.fill().isEmpty()) {
            String reason = outcome.waitReason().map(Enum::name).orElse(WaitingReasons.PRICE_UNAVAILABLE);
            String detail = outcome.waitReason()
                    .map(WaitingReasons::explain)
                    .orElse(WaitingReasons.priceUnavailable(order.symbol()));
            // Rien de nouveau : ni écriture ni avis (un nouvel ordre change toujours : il n'avait pas de raison)
            return order.waitFor(reason, detail, outcome.isStopTriggered(), now) ? finish(order) : order;
        }
        Optional<ExchangeRate> rate = exchangeRates.rate(terms.currency(), account.referenceCurrency());
        if (rate.isEmpty()) {
            boolean isChanged = order.waitFor(
                    WaitingReasons.EXCHANGE_RATE_UNAVAILABLE,
                    WaitingReasons.exchangeRateUnavailable(terms.currency(), account.referenceCurrency()),
                    outcome.isStopTriggered(),
                    now);
            return isChanged ? finish(order) : order;
        }
        if (isRateOfAnotherMode(rate.get(), order)) {
            // Le taux de conversion vient encore d'un rejeu ou d'une simulation (ADR-107 D2) : l'ordre
            // attend un taux de son mode, comme il attendrait un taux pas encore reçu
            boolean isChanged = order.waitFor(
                    WaitingReasons.EXCHANGE_RATE_UNAVAILABLE,
                    WaitingReasons.exchangeRateUnavailable(terms.currency(), account.referenceCurrency()),
                    outcome.isStopTriggered(),
                    now);
            return isChanged ? finish(order) : order;
        }
        SimulatedFill fill = outcome.fill().get();
        UUID executionId = UUID.randomUUID();
        LedgerOutcome recorded = ledger.record(new ExecutedTrade(
                order.portfolioId(),
                executionId,
                order.symbol(),
                terms.assetClass(),
                order.side() == OrderSide.BUY ? TradeSide.BUY : TradeSide.SELL,
                fill.quantity(),
                fill.price(),
                terms.currency(),
                fill.notional(),
                fill.commission(),
                rate.get(),
                now));
        switch (recorded) {
            case LedgerOutcome.Recorded entry -> {
                executions.append(Execution.of(executionId, order, terms.currency(), fill, price, outcome, now));
                order.recordFill(fill.quantity(), fill.price(), outcome.isStopTriggered(), now);
                audit(order, roles, AuditAction.ORDER_EXECUTED, executionDetails(fill, terms, entry));
                if (order.side() == OrderSide.BUY) {
                    protections.findWaitingForOrder(order.id()).forEach(waiting -> {
                        waiting.activate(fill.price(), now);
                        protections.save(waiting);
                    });
                }
            }
            case LedgerOutcome.Refused refusal -> {
                order.reject(refusal.code(), refusal.detail(), now);
                endWaitingProtections(order, now);
                audit(
                        order,
                        roles,
                        AuditAction.ORDER_REJECTED,
                        Map.of("symbol", order.symbol(), "reason", refusal.code()));
            }
        }
        return finish(order);
    }

    /**
     * Un taux croisé (une autre devise) d'un autre mode que l'ordre. Exceptions : la même devise (taux 1,
     * aucune paire) ; une paire sans source réelle, cotée en Simulé alors que le moteur est en Réel
     * différé (ADR-107 D2), qui est le taux réel de ce mode.
     */
    private boolean isRateOfAnotherMode(ExchangeRate rate, Order order) {
        if (rate.pairs().isEmpty()) {
            return false;
        }
        PriceMode rateMode = PriceMode.ofSource(rate.source()).orElse(PriceMode.SIMULATED);
        PriceMode required = order.requiredPriceMode();
        boolean isProviderlessPairInRealMode = rateMode == PriceMode.SIMULATED
                && required == PriceMode.REAL_DELAYED
                && engineMode.current().filter(PriceMode.REAL_DELAYED::equals).isPresent();
        return rateMode != required && !isProviderlessPairInRealMode;
    }

    private TradingAccount lock(Order order) {
        return ledger.lockForTrading(order.portfolioId(), order.ownerId())
                .orElseThrow(() -> new IllegalStateException("portefeuille absent : " + order.portfolioId()));
    }

    private Order finish(Order order) {
        Order saved = orders.save(order);
        notifyOwner(saved);
        return saved;
    }

    private void notifyOwner(Order order) {
        events.publishEvent(
                new OrderUpdated(order.ownerId(), order.id(), order.portfolioId(), order.symbol(), order.status()));
    }

    private void audit(Order order, Set<String> roles, AuditAction action, Map<String, String> details) {
        events.publishEvent(new AuditableAction(
                order.ownerId(), roles, action, ORDER_TARGET, order.id().toString(), details));
    }

    private static Map<String, String> placementDetails(Order order) {
        return Map.of(
                "symbol", order.symbol(),
                "side", order.side().name(),
                "type", order.type().name(),
                "quantity", order.quantity().toPlainString(),
                "portfolioId", order.portfolioId().toString());
    }

    private static Map<String, String> executionDetails(
            SimulatedFill fill, InstrumentTerms terms, LedgerOutcome.Recorded entry) {
        return Map.of(
                "quantity", fill.quantity().toPlainString(),
                "price", fill.price().toPlainString() + " " + terms.currency(),
                "commission", fill.commission().toPlainString() + " " + terms.currency(),
                "cashAfter", entry.cashAfter().toPlainString(),
                "realizedPnl", entry.realizedPnl().toPlainString());
    }
}
