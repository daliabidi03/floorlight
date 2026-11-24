package tn.esprit.floorlight.trading.application;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.market.EngineMode;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.market.LatestPrices;
import tn.esprit.floorlight.market.PriceMode;
import tn.esprit.floorlight.portfolio.PortfolioLedger;
import tn.esprit.floorlight.portfolio.PortfolioRetired;
import tn.esprit.floorlight.shared.AuditAction;
import tn.esprit.floorlight.shared.AuditableAction;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;
import tn.esprit.floorlight.trading.domain.Execution;
import tn.esprit.floorlight.trading.domain.Executions;
import tn.esprit.floorlight.trading.domain.LiveDecision;
import tn.esprit.floorlight.trading.domain.LiveLedger;
import tn.esprit.floorlight.trading.domain.LiveStrategies;
import tn.esprit.floorlight.trading.domain.LiveStrategy;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine.BacktestedStrategy;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine.LiveAnswer;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine.LiveEngineUnavailable;
import tn.esprit.floorlight.trading.domain.LiveStrategyEngine.SamePeriodBacktest;
import tn.esprit.floorlight.trading.domain.Order;
import tn.esprit.floorlight.trading.domain.OrderSide;
import tn.esprit.floorlight.trading.domain.OrderTicket;
import tn.esprit.floorlight.trading.domain.OrderType;
import tn.esprit.floorlight.trading.domain.TimeInForce;

/**
 * Faire tourner une stratégie sur les cotations (EXT-16, ADR-040 D6). Chaque ordre passe par le
 * même chemin qu'un ordre manuel ; seule la décision vient d'ailleurs, et elle est expliquée.
 */
@Service
public class LiveStrategyService {

    /** Une stratégie décide une fois par séance : quelques-unes suffisent, et la veille reste légère. */
    static final int MAX_RUNNING_STRATEGIES = 5;

    private static final String TARGET = "LIVE_STRATEGY";
    private static final String HOLD = "HOLD";
    private static final String BUY = "BUY";
    private static final String NOTHING_AFFORDABLE = "Le capital restant ne paie pas un lot entier.";

    private final LiveStrategies strategies;
    private final LiveStrategyEngine engine;
    private final Executions executions;
    private final OrderService orders;
    private final PortfolioLedger portfolios;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final LatestPrices latestPrices;
    private final EngineMode engineMode;

    LiveStrategyService(
            LiveStrategies strategies,
            LiveStrategyEngine engine,
            Executions executions,
            OrderService orders,
            PortfolioLedger portfolios,
            ApplicationEventPublisher events,
            Clock clock,
            LatestPrices latestPrices,
            EngineMode engineMode) {
        this.strategies = strategies;
        this.engine = engine;
        this.executions = executions;
        this.orders = orders;
        this.portfolios = portfolios;
        this.events = events;
        this.clock = clock;
        this.latestPrices = latestPrices;
        this.engineMode = engineMode;
    }

    /** Une stratégie, son compte et ses décisions. */
    public record LiveView(LiveStrategy strategy, LiveLedger ledger, List<LiveDecision> decisions) {}

    /** L'écart entre la marche réelle et le backtest de la même période. */
    public record LiveGap(SamePeriodBacktest backtest, BigDecimal liveValue, double liveReturn) {

        public double points() {
            return liveReturn - backtest.totalReturn();
        }
    }

    @Transactional
    public LiveStrategy start(
            OrderOwner owner, UUID backtestId, String strategyKey, UUID portfolioId, BigDecimal capital) {
        requireOwnedPortfolio(owner.id(), portfolioId);
        List<LiveStrategy> running = strategies.findByOwner(owner.id()).stream()
                .filter(LiveStrategy::isRunning)
                .toList();
        if (running.size() >= MAX_RUNNING_STRATEGIES) {
            throw new BusinessException(
                    Kind.RULE_VIOLATION,
                    "TOO_MANY_LIVE_STRATEGIES",
                    "Au plus " + MAX_RUNNING_STRATEGIES + " stratégies en direct à la fois.");
        }
        BacktestedStrategy backtested = backtestedOf(owner.id(), backtestId, strategyKey);
        boolean isTaken = running.stream()
                .anyMatch(item ->
                        item.portfolioId().equals(portfolioId) && item.symbol().equals(backtested.symbol()));
        if (isTaken) {
            throw new BusinessException(
                    Kind.CONFLICT,
                    "LIVE_STRATEGY_EXISTS",
                    "Une stratégie tourne déjà sur " + backtested.symbol() + " dans ce portefeuille.");
        }
        LiveStrategy strategy = strategies.save(LiveStrategy.start(
                UUID.randomUUID(),
                owner.id(),
                portfolioId,
                backtested.symbol(),
                backtested.name(),
                backtested.rules(),
                capital,
                backtested.currency(),
                clock.instant()));
        audit(owner, strategy, AuditAction.LIVE_STRATEGY_STARTED);
        return strategy;
    }

    private BacktestedStrategy backtestedOf(UUID ownerId, UUID backtestId, String strategyKey) {
        try {
            return engine.backtested(ownerId, backtestId, strategyKey)
                    .orElseThrow(() -> new BusinessException(
                            Kind.NOT_FOUND, "STRATEGY_NOT_FOUND", "Cette stratégie n'est pas parmi vos backtests."));
        } catch (LiveEngineUnavailable unavailable) {
            throw engineUnavailable();
        }
    }

    @Transactional
    public LiveStrategy stop(OrderOwner owner, UUID strategyId) {
        LiveStrategy strategy = ownedStrategy(owner.id(), strategyId);
        if (strategy.isRunning()) {
            strategy.stop(clock.instant());
            strategies.save(strategy);
            audit(owner, strategy, AuditAction.LIVE_STRATEGY_STOPPED);
        }
        return strategy;
    }

    /** Le portefeuille d'exemple est retiré (ADR-107 D4) : ses stratégies en direct s'arrêtent avec lui. */
    @EventListener
    void onPortfolioRetired(PortfolioRetired retired) {
        for (LiveStrategy strategy : strategies.findRunning()) {
            if (strategy.portfolioId().equals(retired.portfolioId())) {
                strategy.stop(retired.at());
                strategies.save(strategy);
            }
        }
    }

    @Transactional(readOnly = true)
    public List<LiveView> strategiesOf(UUID ownerId) {
        return strategies.findByOwner(ownerId).stream().map(this::viewOf).toList();
    }

    @Transactional(readOnly = true)
    public LiveView strategy(UUID ownerId, UUID strategyId) {
        return viewOf(ownedStrategy(ownerId, strategyId));
    }

    /** L'écart à la dernière clôture ; vide tant qu'aucune séance n'est close depuis le début. */
    @Transactional(readOnly = true)
    public Optional<LiveGap> gapOf(LiveView view) {
        LiveStrategy strategy = view.strategy();
        try {
            return engine.replay(
                            strategy.symbol(),
                            strategy.rules(),
                            strategy.startedAt().atZone(ZoneOffset.UTC).toLocalDate(),
                            strategy.allocatedCapital())
                    .map(backtest -> {
                        BigDecimal value = view.ledger().valueAt(backtest.lastClose());
                        return new LiveGap(
                                backtest,
                                value,
                                value.doubleValue()
                                                / strategy.allocatedCapital().doubleValue()
                                        - 1);
                    });
        } catch (LiveEngineUnavailable unavailable) {
            throw engineUnavailable();
        }
    }

    /**
     * Le passage du ticker pour une stratégie : au plus une décision par clôture, et seulement
     * place ouverte. Un ordre refusé (feu de risque, limite) est enregistré avec sa raison.
     */
    public void decideFor(UUID strategyId) {
        LiveStrategy strategy = strategies.findById(strategyId).orElseThrow();
        List<LiveDecision> decided = strategies.decisionsOf(strategyId);
        LiveLedger ledger = ledgerOf(strategy, decided);
        LiveAnswer answer = engine.decide(strategy.symbol(), strategy.rules(), ledger);
        boolean isAlreadyDecided =
                decided.stream().anyMatch(decision -> decision.closeDay().equals(answer.closeDay()));
        Optional<PriceMode> decidedOn = realPriceModeOf(strategy);
        if (!answer.isSessionOpen() || isAlreadyDecided || !strategy.isRunning() || decidedOn.isEmpty()) {
            return;
        }
        Instant now = clock.instant();
        UUID orderId = null;
        String refusal = null;
        if (!HOLD.equals(answer.action())) {
            if (answer.quantity().signum() == 0) {
                refusal = NOTHING_AFFORDABLE;
            } else {
                try {
                    orderId = place(strategy, answer, decidedOn.get()).id();
                } catch (BusinessException refused) {
                    if (WaitingReasons.MARKET_MODE_CHANGED.equals(refused.code())) {
                        // Le moteur a changé de mode pendant la décision : reportée, jamais inscrite
                        return;
                    }
                    refusal = refused.getMessage();
                }
            }
        }
        strategies.append(new LiveDecision(
                UUID.randomUUID(),
                strategyId,
                answer.closeDay(),
                answer.closePrice(),
                answer.action(),
                answer.reason(),
                orderId,
                refusal,
                now));
    }

    /**
     * Une stratégie en direct décide sur les clôtures réelles : elle ne passe aucun ordre tant que le
     * moteur n'est pas en Réel différé (Rejeu historique ou Simulé, ADR-107 D2) ; la décision est
     * reportée, jamais inscrite. Rend le mode du dernier prix de l'instrument, celui que l'ordre devra
     * retrouver (Simulé pour une action de la Bourse de Tunis, sans source réelle).
     */
    private Optional<PriceMode> realPriceModeOf(LiveStrategy strategy) {
        if (engineMode.current().filter(mode -> mode == PriceMode.REAL_DELAYED).isEmpty()) {
            return Optional.empty();
        }
        return latestPrices.latest(strategy.symbol()).map(LatestPrice::mode);
    }

    private Order place(LiveStrategy strategy, LiveAnswer answer, PriceMode decidedOn) {
        OrderTicket ticket = new OrderTicket(
                strategy.symbol(),
                BUY.equals(answer.action()) ? OrderSide.BUY : OrderSide.SELL,
                OrderType.MARKET,
                answer.quantity(),
                null,
                null,
                TimeInForce.GTC);
        UUID key = UUID.nameUUIDFromBytes((strategy.id() + "-" + answer.closeDay()).getBytes(StandardCharsets.UTF_8));
        return orders.placeForStrategy(strategy.ownerId(), strategy.portfolioId(), ticket, key, decidedOn);
    }

    private LiveView viewOf(LiveStrategy strategy) {
        List<LiveDecision> decided = strategies.decisionsOf(strategy.id());
        return new LiveView(strategy, ledgerOf(strategy, decided), decided);
    }

    private LiveLedger ledgerOf(LiveStrategy strategy, List<LiveDecision> decided) {
        List<LiveLedger.Fill> fills = decided.stream()
                .flatMap(decision -> decision.orderId().stream())
                .flatMap(orderId -> executions.findByOrder(orderId).stream())
                .map(LiveStrategyService::fillOf)
                .toList();
        return LiveLedger.of(strategy.allocatedCapital(), fills);
    }

    private static LiveLedger.Fill fillOf(Execution execution) {
        return new LiveLedger.Fill(
                execution.side() == OrderSide.BUY,
                execution.quantity(),
                execution.price(),
                execution.notional(),
                execution.commission());
    }

    private LiveStrategy ownedStrategy(UUID ownerId, UUID strategyId) {
        return strategies
                .findById(strategyId)
                .filter(found -> found.ownerId().equals(ownerId))
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "LIVE_STRATEGY_NOT_FOUND",
                        "Aucune de vos stratégies en direct ne porte cet identifiant."));
    }

    private void requireOwnedPortfolio(UUID ownerId, UUID portfolioId) {
        if (portfolios.account(portfolioId, ownerId).isEmpty()) {
            throw new BusinessException(
                    Kind.NOT_FOUND,
                    "PORTFOLIO_NOT_FOUND",
                    "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + ".");
        }
    }

    private void audit(OrderOwner owner, LiveStrategy strategy, AuditAction action) {
        events.publishEvent(new AuditableAction(
                owner.id(),
                owner.roles(),
                action,
                TARGET,
                strategy.id().toString(),
                Map.of(
                        "symbol", strategy.symbol(),
                        "portfolioId", strategy.portfolioId().toString(),
                        "allocatedCapital", strategy.allocatedCapital().toPlainString())));
    }

    private static BusinessException engineUnavailable() {
        return new BusinessException(
                Kind.UNAVAILABLE,
                "LIVE_STRATEGY_UNAVAILABLE",
                "Le moteur de stratégies est indisponible pour le moment : réessayez dans un instant.");
    }
}
