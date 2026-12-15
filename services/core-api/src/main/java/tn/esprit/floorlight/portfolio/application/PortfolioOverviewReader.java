package tn.esprit.floorlight.portfolio.application;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Component;
import tn.esprit.floorlight.market.LatestPrice;
import tn.esprit.floorlight.portfolio.PortfolioOverviews;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;
import tn.esprit.floorlight.shared.BusinessException;

/**
 * Le portefeuille d'un coup d'œil (EXT-243, B.3) : les lectures de la page Portefeuilles. La
 * performance passe par market-engine, après la lecture de la base (ADR-108 D16) ; son calcul
 * indisponible n'empêche pas le reste.
 */
@Component
class PortfolioOverviewReader implements PortfolioOverviews {

    /** La variation du jour dans les rendements de la courbe (F-PRF-02). */
    static final String ONE_DAY = "ONE_DAY";
    /** Points de la courbe gardés : environ trois mois de séances, assez pour une mini-courbe. */
    static final int CURVE_POINTS = 64;

    private final PortfolioService portfolios;
    private final PerformanceService performance;

    PortfolioOverviewReader(PortfolioService portfolios, PerformanceService performance) {
        this.portfolios = portfolios;
        this.performance = performance;
    }

    @Override
    public List<PortfolioChoice> portfoliosOf(UUID ownerId, Set<String> roles) {
        return portfolios.list(new PortfolioOwner(ownerId, roles)).stream()
                .map(PortfolioOverviewReader::choiceOf)
                .toList();
    }

    @Override
    public Optional<PortfolioOverview> overviewOf(UUID ownerId, Set<String> roles, UUID portfolioId) {
        PortfolioOwner owner = new PortfolioOwner(ownerId, roles);
        Optional<PortfolioSummary> found = portfolios.list(owner).stream()
                .filter(summary -> summary.id().equals(portfolioId))
                .findFirst();
        if (found.isEmpty()) {
            return Optional.empty();
        }
        PortfolioSummary summary = found.orElseThrow();
        Allocation allocation = portfolios.allocation(owner, portfolioId);
        List<HeldPosition> positions = portfolios.openPositions(owner, portfolioId).stream()
                .map(view -> new HeldPosition(
                        view.position().symbol(),
                        view.position().assetClass(),
                        view.position().quantity(),
                        view.lastPrice().map(LatestPrice::price),
                        view.marketValue()))
                .toList();
        return Optional.of(new PortfolioOverview(
                choiceOf(summary),
                summary.totalValue(),
                summary.cash(),
                summary.initialCapital(),
                summary.investedValue(),
                summary.isValuationComplete(),
                allocation.byAssetClass().stream()
                        .map(slice -> new ExposureShare(slice.key(), slice.share()))
                        .toList(),
                positions,
                performanceOf(ownerId, portfolioId)));
    }

    private Optional<PerformanceGlance> performanceOf(UUID ownerId, UUID portfolioId) {
        PerformanceCurve curve;
        try {
            curve = performance.performanceOf(ownerId, portfolioId).curve();
        } catch (BusinessException problem) {
            if (problem.kind() != BusinessException.Kind.UNAVAILABLE) {
                throw problem;
            }
            return Optional.empty();
        }
        Optional<DayChange> dayChange = curve.returns().stream()
                .filter(periodReturn -> ONE_DAY.equals(periodReturn.period()))
                .findFirst()
                .map(periodReturn -> new DayChange(
                        periodReturn.startDay(),
                        periodReturn.isSinceStart(),
                        periodReturn.startValue(),
                        periodReturn.endValue(),
                        periodReturn.simpleReturn()));
        return Optional.of(new PerformanceGlance(
                dayChange,
                lastPoints(curve.points()),
                curve.benchmark().symbol(),
                curve.benchmark().name(),
                lastPoints(curve.benchmarkPoints()),
                curve.marketMode(),
                curve.hasSyntheticHistory()));
    }

    private static List<ValuePoint> lastPoints(List<PerformanceCurve.ValuePoint> points) {
        return points.subList(Math.max(0, points.size() - CURVE_POINTS), points.size()).stream()
                .map(point -> new ValuePoint(point.day(), point.value()))
                .toList();
    }

    private static PortfolioChoice choiceOf(PortfolioSummary summary) {
        return new PortfolioChoice(
                summary.id(),
                summary.name(),
                summary.referenceCurrency().name(),
                summary.kind().name());
    }
}
