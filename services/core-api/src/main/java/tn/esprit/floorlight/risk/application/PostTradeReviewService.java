package tn.esprit.floorlight.risk.application;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Clock;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Function;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.task.TaskExecutor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;
import tn.esprit.floorlight.market.InstrumentCatalogue;
import tn.esprit.floorlight.market.InstrumentTerms;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.PortfolioHoldings;
import tn.esprit.floorlight.portfolio.TradeRecorded;
import tn.esprit.floorlight.risk.domain.Composition;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskCalculator.RiskCalculatorUnavailable;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskNotifier;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskQuery.RiskHolding;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;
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

    static final int RECENT_REVIEWS = 10;
    private static final int RATIO_SCALE = 6;
    private static final int AMOUNT_SCALE = 8;

    private final PortfolioHoldings portfolios;
    private final InstrumentCatalogue catalogue;
    private final RiskCalculator calculator;
    private final RiskSnapshots snapshots;
    private final RiskNotifier notifier;
    private final TaskExecutor executor;
    private final Clock clock;

    PostTradeReviewService(
            PortfolioHoldings portfolios,
            InstrumentCatalogue catalogue,
            RiskCalculator calculator,
            RiskSnapshots snapshots,
            RiskNotifier notifier,
            @Qualifier("riskReviewExecutor") TaskExecutor executor,
            Clock clock) {
        this.portfolios = portfolios;
        this.catalogue = catalogue;
        this.calculator = calculator;
        this.snapshots = snapshots;
        this.notifier = notifier;
        this.executor = executor;
        this.clock = clock;
    }

    @TransactionalEventListener
    void onTradeRecorded(TradeRecorded trade) {
        executor.execute(() -> review(trade));
    }

    /** Mesure et enregistre l'effet d'une exécution ; une seule fois par exécution. */
    void review(TradeRecorded trade) {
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
                                .map(PostTradeReviewService::ratio)),
                change(comparison, report -> report.diversification().map(RiskReport.Diversification::score)),
                clock.instant()));
        notifier.reviewReady(trade.ownerId(), trade.portfolioId());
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

    private static Optional<Loss> historicalLoss(RiskReport report) {
        return report.portfolio()
                .flatMap(indicators -> indicators.losses().stream()
                        .filter(loss -> loss.method() == VarMethod.HISTORICAL)
                        .findFirst());
    }

    private static BigDecimal ratio(double value) {
        return BigDecimal.valueOf(value).setScale(RATIO_SCALE, RoundingMode.HALF_EVEN);
    }

    private static BigDecimal amount(double value) {
        return BigDecimal.valueOf(value).setScale(AMOUNT_SCALE, RoundingMode.HALF_EVEN);
    }

    private static Composition compositionOf(HoldingsSnapshot snapshot) {
        return new Composition(
                snapshot.referenceCurrency(),
                snapshot.cash(),
                snapshot.holdings().stream()
                        .map(holding -> new Composition.Holding(
                                holding.symbol(),
                                holding.assetClass(),
                                holding.exposureCurrency(),
                                holding.quantity(),
                                holding.value()))
                        .toList());
    }

    private static RiskQuery queryOf(Composition composition) {
        return new RiskQuery(
                composition.referenceCurrency(),
                composition.cash(),
                composition.holdings().stream()
                        .map(holding -> new RiskHolding(holding.symbol(), holding.quantity(), holding.value()))
                        .toList());
    }
}
