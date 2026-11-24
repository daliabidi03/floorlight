package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Currency;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import tn.esprit.floorlight.market.ExchangeRate;
import tn.esprit.floorlight.market.ExchangeRates;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.portfolio.TradingAccount;
import tn.esprit.floorlight.risk.PlannedTrade;
import tn.esprit.floorlight.risk.PreTradeRisk;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.shared.NumberText;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.ExecutionModel;
import tn.esprit.floorlight.trading.domain.ExecutionModel.ExecutionModelUnavailable;
import tn.esprit.floorlight.trading.domain.ExecutionQuery;
import tn.esprit.floorlight.trading.domain.Executions;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderRules;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderSource;
import tn.esprit.floorlight.trading.domain.OrderTicket;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.OrderUpdated;
import tn.esprit.floorlight.trading.domain.Orders;
import tn.esprit.floorlight.trading.domain.Protection;
import tn.esprit.floorlight.trading.domain.ProtectionLevels;
import tn.esprit.floorlight.trading.domain.SimulationOutcome;
import tn.esprit.floorlight.trading.domain.TimeInForce;

/**
 * Ordres de l'utilisateur connecté (TRD-01) : passer, suivre, modifier, annuler. Un utilisateur ne
 * voit que les ordres de ses portefeuilles ; ceux d'un autre sont « introuvables ».
 */
@Service
public class OrderService {

    /** Cible d'audit d'un ordre bloqué avant d'exister : le portefeuille. */
    static final String RISK_TARGET = "PORTFOLIO";

    /** Au plus autant d'ordres par jour sur un portefeuille de concours (EXT-156, anti-triche). */
    static final int MAX_COMPETITION_ORDERS_PER_DAY = 50;

    private final Orders orders;
    private final Executions executions;
    private final PortfolioLedger ledger;
    private final InstrumentCatalogue catalogue;
    private final LatestPrices latestPrices;
    private final ExchangeRates exchangeRates;
    private final PreTradeRisk preTradeRisk;
    private final ExecutionModel model;
    private final OrderExecution execution;
    private final PendingOrders pending;
    private final ApplicationEventPublisher events;
    private final TransactionTemplate transaction;
    private final Clock clock;

    OrderService(
            Orders orders,
            Executions executions,
            PortfolioLedger ledger,
            InstrumentCatalogue catalogue,
            LatestPrices latestPrices,
            ExchangeRates exchangeRates,
            PreTradeRisk preTradeRisk,
            ExecutionModel model,
            OrderExecution execution,
            PendingOrders pending,
            ApplicationEventPublisher events,
            TransactionTemplate transaction,
            Clock clock) {
        this.orders = orders;
        this.executions = executions;
        this.ledger = ledger;
        this.catalogue = catalogue;
        this.latestPrices = latestPrices;
        this.exchangeRates = exchangeRates;
        this.preTradeRisk = preTradeRisk;
        this.model = model;
        this.execution = execution;
        this.pending = pending;
        this.events = events;
        this.transaction = transaction;
        this.clock = clock;
    }

    /**
     * Passe un ordre. La clé d'idempotence (SEC-04) rend l'envoi sans risque à répéter : le même
     * envoi rend le même ordre, sans en créer un second. Un achat peut porter une protection
     * (stop-loss, take-profit, stop suiveur), active dès son exécution (RSK-03).
     */
    public Order place(
            OrderOwner owner,
            UUID portfolioId,
            OrderTicket ticket,
            UUID idempotencyKey,
            Optional<ProtectionLevels> protection) {
        return place(owner, portfolioId, ticket, idempotencyKey, protection, Optional.empty());
    }

    /** Le même ordre, avec sa raison écrite par son auteur (EXT-76). */
    public Order place(
            OrderOwner owner,
            UUID portfolioId,
            OrderTicket ticket,
            UUID idempotencyKey,
            Optional<ProtectionLevels> protection,
            Optional<String> note) {
        if (protection.isPresent() && ticket.side() != OrderSide.BUY) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "PROTECTION_ON_SELL",
                    "Une protection s'attache à un achat : la vente à découvert est fermée (ADR-012 D1).");
        }
        return submit(
                owner,
                portfolioId,
                ticket,
                idempotencyKey,
                OrderSource.MANUAL,
                protection,
                Optional.empty(),
                note,
                Optional.empty());
    }

    /**
     * Un ordre d'une stratégie en direct (EXT-16) : le même chemin qu'un ordre manuel, feu de risque
     * et limites compris. La clé d'idempotence tient à la clôture décidée : une décision ne passe
     * jamais deux ordres.
     */
    Order placeForStrategy(
            UUID ownerId, UUID portfolioId, OrderTicket ticket, UUID idempotencyKey, PriceMode decidedOn) {
        return submit(
                new OrderOwner(ownerId, Set.of()),
                portfolioId,
                ticket,
                idempotencyKey,
                OrderSource.STRATEGY,
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.of(decidedOn));
    }

    /**
     * Vente automatique de toute la position quand sa protection se déclenche (RSK-03) : un ordre
     * au marché, valable jusqu'à annulation. La clé d'idempotence est la protection elle-même : un
     * même déclenchement ne vend jamais deux fois.
     */
    /**
     * Vente au marché de toute la position, lancée par sa protection ; la protection est marquée
     * déclenchée dans la transaction qui enregistre la vente : jamais l'une sans l'autre.
     */
    Order sellForProtection(
            Protection protection, BigDecimal heldQuantity, OrderSource source, BigDecimal triggerPrice) {
        OrderTicket ticket = new OrderTicket(
                protection.symbol(), OrderSide.SELL, OrderType.MARKET, heldQuantity, null, null, TimeInForce.GTC);
        return submit(
                new OrderOwner(protection.ownerId(), Set.of()),
                protection.portfolioId(),
                ticket,
                protection.id(),
                source,
                Optional.empty(),
                Optional.of(new ProtectionSale(protection.id(), triggerPrice)),
                Optional.empty(),
                Optional.of(protection.requiredPriceMode()));
    }

    private Order submit(
            OrderOwner owner,
            UUID portfolioId,
            OrderTicket ticket,
            UUID idempotencyKey,
            OrderSource source,
            Optional<ProtectionLevels> protection,
            Optional<ProtectionSale> protectionSale,
            Optional<String> note,
            Optional<PriceMode> requiredMode) {
        Optional<Order> already = orders.findByOwnerAndIdempotencyKey(owner.id(), idempotencyKey);
        if (already.isPresent()) {
            return sameRequest(already.get(), portfolioId, ticket);
        }
        TradingAccount account =
                ledger.account(portfolioId, owner.id()).orElseThrow(() -> portfolioNotFound(portfolioId));
        requireTradingOpen(account);
        InstrumentTerms terms = tradableTerms(ticket.symbol());
        OrderRules.check(ticket, terms.tickSize(), terms.lotSize()).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        requireHeldQuantity(account, ticket);
        LatestPrice price = latestPrices.latest(ticket.symbol()).orElseThrow(() -> priceUnavailable(ticket.symbol()));
        // Un ordre automatique (vente d'une protection, stratégie) relit le prix après sa décision : si
        // le moteur a changé de mode entre-temps, il ne part pas à ce prix-là (ADR-107 D2)
        requiredMode.filter(mode -> mode != price.mode()).ifPresent(mode -> {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    WaitingReasons.MARKET_MODE_CHANGED,
                    WaitingReasons.marketModeChanged(mode, price.mode()));
        });
        protection.flatMap(levels -> levels.check(price.price())).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        if (exchangeRates.rate(terms.currency(), account.referenceCurrency()).isEmpty()) {
            throw rateUnavailable(terms.currency(), account.referenceCurrency());
        }
        Optional<String> riskLight = source.isCheckedAgainstRiskLimits()
                ? Optional.of(requireWithinRiskLimits(owner, portfolioId, ticket, ticket.quantity()))
                : Optional.empty();
        SimulationOutcome outcome = simulate(ExecutionQuery.of(ticket, ticket.quantity(), false, price.price()));
        Instant now = clock.instant();
        Order draft = Order.place(
                UUID.randomUUID(),
                portfolioId,
                owner.id(),
                idempotencyKey,
                ticket,
                source,
                outcome.sessionClosesAt(),
                now);
        note.ifPresent(draft::describe);
        riskLight.ifPresent(draft::recordRiskLight);
        draft.recordPriceMode(price.mode());
        Order placed;
        try {
            placed = execution.recordNew(draft, terms, price, outcome, owner.roles(), protection, protectionSale);
        } catch (DataIntegrityViolationException sameKeyAtTheSameTime) {
            // Deux envois simultanés de la même clé : le premier a gagné, le second rend son ordre
            return orders.findByOwnerAndIdempotencyKey(owner.id(), idempotencyKey)
                    .orElseThrow(() -> sameKeyAtTheSameTime);
        }
        pending.watch(placed);
        if (protection.isPresent()) {
            // La protection doit voir les cours dès l'exécution de l'achat, même immédiate
            pending.watchSymbol(placed.symbol());
        }
        return placed;
    }

    /** Ce que donnerait l'ordre maintenant, sans rien enregistrer : prix, frais, total converti. */
    public OrderPreview preview(OrderOwner owner, UUID portfolioId, OrderTicket ticket) {
        TradingAccount account =
                ledger.account(portfolioId, owner.id()).orElseThrow(() -> portfolioNotFound(portfolioId));
        requireTradingOpen(account);
        InstrumentTerms terms = tradableTerms(ticket.symbol());
        OrderRules.check(ticket, terms.tickSize(), terms.lotSize()).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        requireHeldQuantity(account, ticket);
        LatestPrice price = latestPrices.latest(ticket.symbol()).orElseThrow(() -> priceUnavailable(ticket.symbol()));
        ExchangeRate rate = exchangeRates
                .rate(terms.currency(), account.referenceCurrency())
                .orElseThrow(() -> rateUnavailable(terms.currency(), account.referenceCurrency()));
        SimulationOutcome outcome = simulate(ExecutionQuery.of(ticket, ticket.quantity(), false, price.price()));
        int decimals = Currency.getInstance(account.referenceCurrency()).getDefaultFractionDigits();
        Optional<BigDecimal> settlement = outcome.fill().map(fill -> convert(fill.notional(), rate, decimals));
        Optional<BigDecimal> fee = outcome.fill().map(fill -> convert(fill.commission(), rate, decimals));
        Optional<BigDecimal> cashAfter = settlement.flatMap(amount -> fee.map(fees -> ticket.side() == OrderSide.BUY
                ? account.cash().subtract(amount).subtract(fees)
                : account.cash().add(amount).subtract(fees)));
        return new OrderPreview(outcome, account.referenceCurrency(), account.cash(), rate, settlement, fee, cashAfter);
    }

    private static BigDecimal convert(BigDecimal amount, ExchangeRate rate, int decimals) {
        return amount.multiply(rate.rate()).setScale(decimals, RoundingMode.HALF_EVEN);
    }

    private static BusinessException priceUnavailable(String symbol) {
        return new BusinessException(
                Kind.RULE_VIOLATION,
                "PRICE_UNAVAILABLE",
                "Aucun prix n'a encore été reçu pour " + symbol + " : réessayez dans un instant.");
    }

    private static BusinessException rateUnavailable(String from, String to) {
        return new BusinessException(
                Kind.RULE_VIOLATION, "EXCHANGE_RATE_UNAVAILABLE", WaitingReasons.exchangeRateUnavailable(from, to));
    }

    public List<Order> list(OrderOwner owner, UUID portfolioId) {
        ledger.account(portfolioId, owner.id()).orElseThrow(() -> portfolioNotFound(portfolioId));
        return orders.findByPortfolio(portfolioId);
    }

    public Order get(OrderOwner owner, UUID orderId) {
        return owned(owner, orderId);
    }

    public List<Execution> executionsOf(OrderOwner owner, UUID orderId) {
        return executions.findByOrder(owned(owner, orderId).id());
    }

    /** Annule ce qui reste d'un ordre actif ; ce qui est déjà exécuté le reste. */
    public Order cancel(OrderOwner owner, UUID orderId) {
        Order order = owned(owner, orderId);
        Order cancelled = transaction.execute(status -> {
            ledger.lockForTrading(order.portfolioId(), owner.id());
            Order current = orders.findById(orderId).orElseThrow(() -> orderNotFound(orderId));
            requireActive(current);
            current.cancel("CANCELLED_BY_USER", "Annulé par vous.", clock.instant());
            execution.endWaitingProtections(current, clock.instant());
            audit(owner, current, AuditAction.ORDER_CANCELLED, Map.of("symbol", current.symbol()));
            events.publishEvent(new OrderUpdated(
                    current.ownerId(), current.id(), current.portfolioId(), current.symbol(), current.status()));
            return orders.save(current);
        });
        return cancelled;
    }

    /** Nouvelle quantité ou nouveaux cours d'un ordre actif, puis nouvel essai au prix du moment. */
    public Order modify(OrderOwner owner, UUID orderId, OrderChange change) {
        Order order = owned(owner, orderId);
        InstrumentTerms terms = tradableTerms(order.symbol());
        OrderTicket ticket = new OrderTicket(
                order.symbol(),
                order.side(),
                order.type(),
                change.quantity(),
                change.limitPrice(),
                change.stopPrice(),
                order.timeInForce());
        OrderRules.check(ticket, terms.tickSize(), terms.lotSize()).ifPresent(problem -> {
            throw new BusinessException(Kind.RULE_VIOLATION, problem.code(), problem.detail());
        });
        if (order.source().isCheckedAgainstRiskLimits()) {
            requireWithinRiskLimits(
                    owner, order.portfolioId(), ticket, change.quantity().subtract(order.filledQuantity()));
        }
        Order modified = transaction.execute(status -> {
            ledger.lockForTrading(order.portfolioId(), owner.id());
            Order current = orders.findById(orderId).orElseThrow(() -> orderNotFound(orderId));
            requireActive(current);
            if (current.version() != change.expectedVersion()) {
                throw new BusinessException(
                        Kind.CONFLICT,
                        "ORDER_CHANGED",
                        "L'ordre a changé entre-temps (exécution partielle ?) : rechargez-le, puis recommencez.");
            }
            if (change.quantity().compareTo(current.filledQuantity()) <= 0) {
                throw new BusinessException(
                        Kind.RULE_VIOLATION,
                        "QUANTITY_BELOW_FILLED",
                        "La quantité doit dépasser celle déjà exécutée (" + NumberText.compact(current.filledQuantity())
                                + ").");
            }
            current.modify(change.quantity(), change.limitPrice(), change.stopPrice(), clock.instant());
            audit(
                    owner,
                    current,
                    AuditAction.ORDER_MODIFIED,
                    Map.of(
                            "quantity", change.quantity().toPlainString(),
                            "limitPrice", String.valueOf(change.limitPrice()),
                            "stopPrice", String.valueOf(change.stopPrice())));
            return orders.save(current);
        });
        pending.watch(modified);
        pending.evaluateSoon(modified.symbol());
        return modified;
    }

    private SimulationOutcome simulate(ExecutionQuery query) {
        try {
            return model.simulate(query);
        } catch (ExecutionModelUnavailable unavailable) {
            throw new BusinessException(
                    Kind.UNAVAILABLE,
                    "EXECUTION_UNAVAILABLE",
                    "Service d'exécution indisponible, réessayez dans un instant.");
        }
    }

    private InstrumentTerms tradableTerms(String symbol) {
        InstrumentTerms terms = catalogue
                .find(symbol)
                .orElseThrow(() -> new BusinessException(
                        Kind.RULE_VIOLATION,
                        "INSTRUMENT_UNKNOWN",
                        "Aucun instrument du catalogue n'a le symbole " + symbol + "."));
        if (!terms.isTradable()) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "INSTRUMENT_NOT_TRADABLE",
                    terms.name() + " est un indice : il se suit, il ne s'achète pas.");
        }
        return terms;
    }

    /** Vente à découvert fermée en Phase 4 (ADR-012 D1) : on ne vend que ce que l'on détient. */
    /** Un portefeuille de concours ne se trade que pendant le concours (ADR-026 D1). */
    private void requireTradingOpen(TradingAccount account) {
        Instant now = clock.instant();
        if (!account.isTradingOpenAt(now)) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "TRADING_WINDOW_CLOSED",
                    account.window().orElseThrow().closedReason(now));
        }
        // Garde-fou des concours (EXT-156) : un portefeuille de concours passe au plus 50 ordres
        // par jour (UTC) ; au-delà, c'est du bruit qui tente sa chance, pas une stratégie
        if (account.window().isPresent()) {
            Instant dayStart = now.truncatedTo(ChronoUnit.DAYS);
            if (orders.countByPortfolioSince(account.portfolioId(), dayStart) >= MAX_COMPETITION_ORDERS_PER_DAY) {
                throw new BusinessException(
                        Kind.RULE_VIOLATION,
                        "COMPETITION_ORDER_LIMIT",
                        "Un portefeuille de concours passe au plus " + MAX_COMPETITION_ORDERS_PER_DAY
                                + " ordres par jour : reprenez demain.");
            }
        }
    }

    private static void requireHeldQuantity(TradingAccount account, OrderTicket ticket) {
        if (ticket.side() == OrderSide.SELL
                && account.heldQuantity(ticket.symbol()).compareTo(ticket.quantity()) < 0) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "SHORT_SELLING_NOT_OPEN",
                    "La vente à découvert n'est pas ouverte dans cette version : vous détenez "
                            + NumberText.compact(account.heldQuantity(ticket.symbol())) + " " + ticket.symbol() + ".");
        }
    }

    private static Order sameRequest(Order existing, UUID portfolioId, OrderTicket ticket) {
        OrderTicket stored = existing.ticket();
        boolean isSame = existing.portfolioId().equals(portfolioId)
                && stored.symbol().equals(ticket.symbol())
                && stored.side() == ticket.side()
                && stored.type() == ticket.type()
                && stored.quantity().compareTo(ticket.quantity()) == 0;
        if (!isSame) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "IDEMPOTENCY_KEY_REUSED",
                    "Cette clé d'envoi a déjà servi pour un autre ordre : générez-en une nouvelle.");
        }
        return existing;
    }

    private Order owned(OrderOwner owner, UUID orderId) {
        return orders.findById(orderId)
                .filter(order -> order.ownerId().equals(owner.id()))
                .orElseThrow(() -> orderNotFound(orderId));
    }

    private static void requireActive(Order order) {
        if (!order.isActive()) {
            throw new BusinessException(
                    Kind.CONFLICT, "ORDER_NOT_ACTIVE", "Cet ordre est déjà terminé : il ne peut plus être changé.");
        }
    }

    /**
     * Les limites de risque du portefeuille, revérifiées au passage de l'ordre (RSK-01, ADR-012 D14) :
     * l'aperçu de l'écran n'est jamais pris pour acquis. Un ordre bloqué n'est pas créé ; la tentative
     * est inscrite au journal d'audit. Rend le feu, gardé avec l'ordre (EXT-147).
     */
    private String requireWithinRiskLimits(
            OrderOwner owner, UUID portfolioId, OrderTicket ticket, BigDecimal remainingQuantity) {
        Optional<BigDecimal> price =
                Optional.ofNullable(ticket.limitPrice()).or(() -> Optional.ofNullable(ticket.stopPrice()));
        PlannedTrade trade =
                new PlannedTrade(ticket.symbol(), ticket.side() == OrderSide.BUY, remainingQuantity, price);
        PreTradeRisk.PreTradeVerdict verdict = preTradeRisk.verdict(owner.id(), portfolioId, trade);
        verdict.blockingReason().ifPresent(reason -> {
            events.publishEvent(new AuditableAction(
                    owner.id(),
                    owner.roles(),
                    AuditAction.ORDER_BLOCKED_BY_RISK,
                    RISK_TARGET,
                    portfolioId.toString(),
                    Map.of(
                            "symbol", ticket.symbol(),
                            "side", ticket.side().name(),
                            "quantity", remainingQuantity.toPlainString())));
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "RISK_LIMIT_EXCEEDED",
                    "Ordre refusé. " + reason
                            + " Réduisez la quantité, ou modifiez les limites de risque du portefeuille.");
        });
        return verdict.light();
    }

    private void audit(OrderOwner owner, Order order, AuditAction action, Map<String, String> details) {
        events.publishEvent(new AuditableAction(
                owner.id(),
                owner.roles(),
                action,
                OrderExecution.ORDER_TARGET,
                order.id().toString(),
                details));
    }

    private static BusinessException portfolioNotFound(UUID portfolioId) {
        return new BusinessException(
                Kind.NOT_FOUND,
                "PORTFOLIO_NOT_FOUND",
                "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + ".");
    }

    private static BusinessException orderNotFound(UUID orderId) {
        return new BusinessException(
                Kind.NOT_FOUND, "ORDER_NOT_FOUND", "Aucun de vos ordres ne porte l'identifiant " + orderId + ".");
    }
}
