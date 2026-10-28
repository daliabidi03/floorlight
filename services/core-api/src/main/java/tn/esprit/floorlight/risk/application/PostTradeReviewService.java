package tn.esprit.floorlight.risk.application;

import static tn.esprit.floorlight.risk.application.RiskInputs.compositionOf;
import static tn.esprit.floorlight.risk.application.RiskInputs.historicalLoss;
import static tn.esprit.floorlight.risk.application.RiskInputs.queryOf;
import static tn.esprit.floorlight.risk.application.RiskInputs.ratio;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.core.task.TaskRejectedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.portfolio.TradeRecorded;
import tn.esprit.floorlight.risk.domain.Composition;
import tn.esprit.floorlight.risk.domain.LimitRule;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskCalculator.RiskCalculatorUnavailable;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskNotifier;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskSnapshot;
import tn.esprit.floorlight.risk.domain.RiskSnapshot.Change;
import tn.esprit.floorlight.risk.domain.RiskSnapshots;
import tn.esprit.floorlight.shared.BusinessException;
import tn.esprit.floorlight.shared.BusinessException.Kind;

/**
 * Effet de chaque exécution sur le risque du portefeuille (RSK-04, ADR-012 D16) : après la
 * validation de l'exécution, sur un fil à part, le portefeuille est mesuré juste avant et juste
 * après. Les liquidités et la quantité de l'instrument viennent de l'exécution elle-même ; les
 * autres positions et tous les cours sont ceux du moment de la mesure, pour que l'écart ne tienne
 * qu'à l'ordre. VaR, volatilité et diversification viennent de market-engine en un seul appel.
 * Toute exécution compte : à la main, ordre en attente, protection.
 */
@Service
public class PostTradeReviewService {

    private static final Logger LOGGER = LoggerFactory.getLogger(PostTradeReviewService.class);

    static final int RECENT_REVIEWS = 10;
    private static final int AMOUNT_SCALE = 8;

    private final PortfolioHoldings portfolios;
    private final InstrumentCatalogue catalogue;
    private final RiskCalculator calculator;
    private final RiskSnapshots snapshots;
    private final RiskNotifier notifier;
    private final RiskAlertService alerts;
    private final TaskExecutor executor;
    private final PendingChecks pendingChecks;
    private final Clock clock;

    PostTradeReviewService(
            PortfolioHoldings portfolios,
            InstrumentCatalogue catalogue,
            RiskCalculator calculator,
            RiskSnapshots snapshots,
            RiskNotifier notifier,
            RiskAlertService alerts,
            @Qualifier("riskReviewExecutor") TaskExecutor executor,
            PendingChecks pendingChecks,
            Clock clock) {
        this.portfolios = portfolios;
        this.catalogue = catalogue;
        this.calculator = calculator;
        this.snapshots = snapshots;
        this.notifier = notifier;
        this.alerts = alerts;
        this.executor = executor;
        this.pendingChecks = pendingChecks;
        this.clock = clock;
    }

    @TransactionalEventListener(phase = TransactionPhase.BEFORE_COMMIT)
    void markReviewPending(TradeRecorded trade) {
        pendingChecks.add(trade.portfolioId());
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_ROLLBACK)
    void forgetReview(TradeRecorded trade) {
        pendingChecks.remove(trade.portfolioId());
    }

    /** Les limites sont lues tout de suite : l'ordre sera jugé avec celles de son exécution. */
    @TransactionalEventListener
    void onTradeRecorded(TradeRecorded trade) {
        List<LimitRule> limitsAtExecution = alerts.limitsInForce(trade.portfolioId());
        try {
            executor.execute(() -> {
                try {
                    review(trade, limitsAtExecution);
                } finally {
                    pendingChecks.remove(trade.portfolioId());
                }
            });
        } catch (TaskRejectedException queueFull) {
            // File pleine : le contrôle n'aura pas lieu, la veille du marché reprend ce portefeuille
            pendingChecks.remove(trade.portfolioId());
            LOGGER.atWarn()
                    .addKeyValue("portfolioId", trade.portfolioId())
                    .log("File des mesures de risque pleine : contrôle laissé à la veille du marché");
        }
    }

    /** Mesure et enregistre l'effet d'une exécution ; une seule fois par exécution. */
    void review(TradeRecorded trade, List<LimitRule> limitsAtExecution) {
        if (snapshots.existsByExecutionId(trade.executionId())) {
            return;
        }
        Optional<HoldingsSnapshot> holdings = portfolios.holdings(trade.portfolioId(), trade.ownerId());
        Optional<InstrumentTerms> terms = catalogue.find(trade.symbol());
        if (holdings.isEmpty() || terms.isEmpty()) {
            return;
        }
        Composition now = compositionOf(holdings.get());
        BigDecimal unitValue = unitValueOf(now, trade);
        Composition before =
                now.with(holdingOf(trade, terms.get(), trade.quantityBefore(), unitValue), trade.cashBefore());
        Composition after =
                now.with(holdingOf(trade, terms.get(), trade.quantityAfter(), unitValue), trade.cashAfter());
        Optional<RiskComparison> comparison = compare(before, after);
        snapshots.save(RiskSnapshot.of(
                new RiskSnapshot.Trade(
                        trade.portfolioId(),
                        trade.ownerId(),
                        trade.executionId(),
                        trade.symbol(),
                        trade.side().name(),
                        trade.quantity(),
                        trade.executedAt()),
                before,
                after,
                change(comparison, report -> historicalLoss(report).map(loss -> ratio(loss.valueAtRiskRatio()))),
                change(comparison, report -> historicalLoss(report).map(loss -> amount(loss.valueAtRisk()))),
                change(
                        comparison,
                        report -> report.portfolio()
                                .flatMap(RiskReport.PortfolioIndicators::annualizedVolatility)
                                .map(RiskInputs::ratio)),
                change(comparison, report -> report.diversification().map(RiskReport.Diversification::score)),
                clock.instant()));
        notifier.reviewReady(trade.ownerId(), trade.portfolioId());
        alerts.afterTrade(trade.portfolioId(), trade.ownerId(), after, varAfter(after, comparison), limitsAtExecution);
    }

    /** VaR d'après en part de la valeur, pour les alertes ; nulle sans position ; vide si non mesurée. */
    private static Optional<BigDecimal> varAfter(Composition after, Optional<RiskComparison> comparison) {
        if (after.holdings().isEmpty()) {
            return Optional.of(BigDecimal.ZERO);
        }
        return comparison.flatMap(found -> historicalLoss(found.after())).map(loss -> ratio(loss.valueAtRiskRatio()));
    }

    /** Les dernières exécutions de ce portefeuille et leur effet, depuis la dernière réinitialisation. */
    public PostTradeReviews recent(UUID ownerId, UUID portfolioId) {
        HoldingsSnapshot holdings = portfolios
                .holdings(portfolioId, ownerId)
                .orElseThrow(() -> new BusinessException(
                        Kind.NOT_FOUND,
                        "PORTFOLIO_NOT_FOUND",
                        "Aucun de vos portefeuilles ne porte l'identifiant " + portfolioId + "."));
        return new PostTradeReviews(
                holdings.referenceCurrency(),
                snapshots.findRecent(portfolioId, holdings.resetAt().orElse(Instant.EPOCH), RECENT_REVIEWS));
    }

    /**
     * Valeur d'une unité de l'instrument exécuté, en devise du portefeuille : celle de la position
     * du moment (même cours pour avant et après) ; le prix de l'exécution si elle a disparu.
     */
    private static BigDecimal unitValueOf(Composition now, TradeRecorded trade) {
        return now.holdings().stream()
                .filter(holding -> holding.symbol().equals(trade.symbol())
                        && holding.quantity().signum() != 0)
                .findFirst()
                .map(holding -> holding.value().divide(holding.quantity(), AMOUNT_SCALE, RoundingMode.HALF_EVEN))
                .orElse(trade.unitValue());
    }

    private static Composition.Holding holdingOf(
            TradeRecorded trade, InstrumentTerms terms, BigDecimal quantity, BigDecimal unitValue) {
        return new Composition.Holding(
                trade.symbol(),
                terms.assetClass(),
                HoldingsSnapshot.exposureCurrencyOf(terms.symbol(), terms.assetClass(), terms.currency()),
                quantity,
                unitValue.multiply(quantity).setScale(AMOUNT_SCALE, RoundingMode.HALF_EVEN));
    }

    private Optional<RiskComparison> compare(Composition before, Composition after) {
        if (before.cash().signum() < 0 || after.cash().signum() < 0) {
            return Optional.empty();
        }
        try {
            return Optional.of(calculator.compare(queryOf(before), queryOf(after)));
        } catch (RiskCalculatorUnavailable unavailable) {
            return Optional.empty();
        }
    }

    private static <T> Change<T> change(
            Optional<RiskComparison> comparison, Function<RiskReport, Optional<T>> indicator) {
        return comparison
                .map(found -> new Change<>(indicator.apply(found.before()), indicator.apply(found.after())))
                .orElseGet(Change::none);
    }

    private static BigDecimal amount(double value) {
        return BigDecimal.valueOf(value).setScale(AMOUNT_SCALE, RoundingMode.HALF_EVEN);
    }
}
