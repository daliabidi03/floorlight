package tn.esprit.floorlight.portfolio.application;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.floorlight.portfolio.WeeklyPortfolioFacts;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve.ValuePoint;
import tn.esprit.floorlight.portfolio.domain.Portfolio;
import tn.esprit.floorlight.portfolio.domain.PortfolioKind;
import tn.esprit.floorlight.portfolio.domain.PortfolioTransactions;
import tn.esprit.floorlight.portfolio.domain.Portfolios;
import tn.esprit.floorlight.portfolio.domain.Positions;
import tn.esprit.floorlight.portfolio.domain.TransactionKind;

/** Une semaine d'un portefeuille : sa courbe, ses frais, et sa valeur au moment du rapport. */
@Service
@Transactional(readOnly = true)
class WeeklyPortfolioFactsService implements WeeklyPortfolioFacts {

    private final Portfolios portfolios;
    private final Positions positions;
    private final PortfolioTransactions transactions;
    private final PerformanceService performance;
    private final PortfolioValuation valuation;

    WeeklyPortfolioFactsService(
            Portfolios portfolios,
            Positions positions,
            PortfolioTransactions transactions,
            PerformanceService performance,
            PortfolioValuation valuation) {
        this.portfolios = portfolios;
        this.positions = positions;
        this.transactions = transactions;
        this.performance = performance;
        this.valuation = valuation;
    }

    @Override
    public List<UUID> personalPortfoliosOpenedBefore(Instant moment) {
        return portfolios.findAll().stream()
                .filter(portfolio -> isPersonalAndOpenedBefore(portfolio, moment))
                .map(Portfolio::id)
                .toList();
    }

    @Override
    public Optional<PortfolioWeek> weekOf(UUID portfolioId, LocalDate firstDay, LocalDate lastDay) {
        Instant end = lastDay.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        return portfolios
                .findById(portfolioId)
                .filter(portfolio -> isPersonalAndOpenedBefore(portfolio, end))
                .map(portfolio -> weekOf(portfolio, firstDay, lastDay));
    }

    private static boolean isPersonalAndOpenedBefore(Portfolio portfolio, Instant moment) {
        return portfolio.kind() == PortfolioKind.PERSONAL
                && portfolio.createdAt().isBefore(moment);
    }

    private PortfolioWeek weekOf(Portfolio portfolio, LocalDate firstDay, LocalDate lastDay) {
        PerformanceCurve curve =
                performance.performanceOf(portfolio.ownerId(), portfolio.id()).curve();
        Optional<Double> opening = lastValueBefore(curve.points(), firstDay);
        Optional<Double> closing = lastValueBefore(curve.points(), lastDay.plusDays(1));
        PortfolioSummary summary = valuation.summarize(portfolio, positions.findOpenByPortfolio(portfolio.id()));
        return new PortfolioWeek(
                portfolio.id(),
                portfolio.ownerId(),
                portfolio.name(),
                portfolio.referenceCurrency().name(),
                portfolio.cash(),
                summary.totalValue(),
                summary.isValuationComplete(),
                opening,
                closing,
                simpleReturn(opening, closing),
                curve.benchmark().name(),
                simpleReturn(
                        lastValueBefore(curve.benchmarkPoints(), firstDay),
                        lastValueBefore(curve.benchmarkPoints(), lastDay.plusDays(1))),
                feesDuring(portfolio.id(), firstDay, lastDay),
                curve.marketMode(),
                curve.hasSyntheticHistory(),
                positionLines(portfolio));
    }

    private List<PositionLine> positionLines(Portfolio portfolio) {
        return valuation.valueOpenPositions(portfolio).stream()
                .map(view -> new PositionLine(
                        view.position().symbol(),
                        view.position().quantity(),
                        view.position().currency(),
                        view.marketValue(),
                        view.unrealizedPnl()))
                .toList();
    }

    private static Optional<Double> lastValueBefore(List<ValuePoint> points, LocalDate day) {
        return points.stream()
                .filter(point -> point.day().isBefore(day))
                .reduce((earlier, later) -> later)
                .map(ValuePoint::value);
    }

    private static Optional<Double> simpleReturn(Optional<Double> opening, Optional<Double> closing) {
        return opening.filter(value -> value != 0).flatMap(start -> closing.map(end -> end / start - 1));
    }

    private BigDecimal feesDuring(UUID portfolioId, LocalDate firstDay, LocalDate lastDay) {
        Instant start = firstDay.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant end = lastDay.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        return transactions.findByPortfolio(portfolioId).stream()
                .filter(line -> line.kind() == TransactionKind.FEE)
                .filter(line ->
                        !line.occurredAt().isBefore(start) && line.occurredAt().isBefore(end))
                .map(line -> line.amount().abs())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
}
