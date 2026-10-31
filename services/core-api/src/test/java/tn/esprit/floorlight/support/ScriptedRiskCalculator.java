package tn.esprit.floorlight.support;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import tn.esprit.floorlight.risk.domain.RiskCalculator;
import tn.esprit.floorlight.risk.domain.RiskComparison;
import tn.esprit.floorlight.risk.domain.RiskQuery;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.Benchmark;
import tn.esprit.floorlight.risk.domain.RiskReport.Exposure;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.PortfolioIndicators;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskStatus;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;

/**
 * Calcul du risque des tests : market-engine (et ses formules, testées de son côté) ne tourne pas.
 * Garde la dernière composition reçue ; répond le rapport prévu par le test, ou simule une panne.
 */
public class ScriptedRiskCalculator implements RiskCalculator {

    private final AtomicReference<RiskQuery> lastQuery = new AtomicReference<>();
    private final AtomicReference<RiskQuery> lastComparedBefore = new AtomicReference<>();
    private final AtomicReference<RiskReport> nextReport = new AtomicReference<>();
    private final AtomicReference<RiskComparison> nextComparison = new AtomicReference<>();
    private final AtomicInteger singleCalls = new AtomicInteger();
    private final AtomicInteger batchCalls = new AtomicInteger();
    private final AtomicInteger batchedPortfolios = new AtomicInteger();
    private final List<Integer> batchSizes = new CopyOnWriteArrayList<>();
    private volatile boolean isUnavailable;

    @Override
    public RiskReport report(RiskQuery query) {
        singleCalls.incrementAndGet();
        lastQuery.set(query);
        if (isUnavailable) {
            throw new RiskCalculatorUnavailable("panne simulée", null);
        }
        RiskReport planned = nextReport.get();
        return planned != null ? planned : emptyReport();
    }

    @Override
    public RiskComparison compare(RiskQuery before, RiskQuery after) {
        lastComparedBefore.set(before);
        lastQuery.set(after);
        if (isUnavailable) {
            throw new RiskCalculatorUnavailable("panne simulée", null);
        }
        RiskComparison planned = nextComparison.get();
        return planned != null ? planned : new RiskComparison(emptyReport(), emptyReport());
    }

    @Override
    public List<RiskReport> reportAll(List<RiskQuery> queries) {
        batchCalls.incrementAndGet();
        batchedPortfolios.addAndGet(queries.size());
        batchSizes.add(queries.size());
        queries.forEach(lastQuery::set);
        if (isUnavailable) {
            throw new RiskCalculatorUnavailable("panne simulée", null);
        }
        RiskReport planned = nextReport.get();
        return queries.stream()
                .map(query -> planned != null ? planned : emptyReport())
                .toList();
    }

    /** Appels d'un seul portefeuille ({@code report}) depuis la dernière remise à zéro. */
    public int singleCalls() {
        return singleCalls.get();
    }

    /** Appels d'un lot ({@code reportAll}) depuis la dernière remise à zéro. */
    public int batchCalls() {
        return batchCalls.get();
    }

    /** Nombre de portefeuilles de chaque appel d'un lot, dans l'ordre. */
    public List<Integer> batchSizes() {
        return List.copyOf(batchSizes);
    }

    /** Portefeuilles mesurés par lots depuis la dernière remise à zéro. */
    public int batchedPortfolios() {
        return batchedPortfolios.get();
    }

    /** Prochaine réponse de la comparaison avant / après. */
    public void thenCompare(RiskComparison comparison) {
        nextComparison.set(comparison);
    }

    public void thenAnswer(RiskReport report) {
        nextReport.set(report);
    }

    public void setUnavailable(boolean isUnavailable) {
        this.isUnavailable = isUnavailable;
    }

    public Optional<RiskQuery> lastQuery() {
        return Optional.ofNullable(lastQuery.get());
    }

    /** Le « avant » de la dernière comparaison. */
    public Optional<RiskQuery> lastComparedBefore() {
        return Optional.ofNullable(lastComparedBefore.get());
    }

    public void reset() {
        lastQuery.set(null);
        lastComparedBefore.set(null);
        nextReport.set(null);
        nextComparison.set(null);
        singleCalls.set(0);
        batchCalls.set(0);
        batchedPortfolios.set(0);
        batchSizes.clear();
        isUnavailable = false;
    }

    /** Que des liquidités : aucune position, aucun indicateur. */
    public static RiskReport emptyReport() {
        return new RiskReport(
                RiskStatus.NO_POSITION,
                0.95,
                1,
                0,
                Optional.empty(),
                Optional.<LocalDate>empty(),
                new Exposure(Optional.of(0.0), Optional.of(0.0), Optional.empty(), Optional.empty()),
                Optional.empty(),
                List.of(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                new Benchmark("SPX", "S&P 500", false),
                Optional.empty(),
                "SIMULATED",
                List.of(),
                false,
                10_000,
                20_261_028L);
    }

    /** Un rapport dont seule compte la VaR historique 95 % à 1 jour, en part de la valeur (F-RSK-02). */
    public static RiskReport withHistoricalVar(double valueAtRiskRatio) {
        RiskReport empty = emptyReport();
        return new RiskReport(
                RiskStatus.COMPLETE,
                empty.confidence(),
                empty.horizonDays(),
                252,
                empty.firstDay(),
                empty.lastDay(),
                empty.exposure(),
                Optional.of(new PortfolioIndicators(
                        0.0,
                        Optional.empty(),
                        Optional.empty(),
                        Optional.empty(),
                        0.0,
                        Optional.empty(),
                        List.of(new Loss(VarMethod.HISTORICAL, 0.0, valueAtRiskRatio, 0.0, valueAtRiskRatio)))),
                List.of(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                Optional.empty(),
                empty.benchmark(),
                Optional.empty(),
                empty.marketMode(),
                List.of(),
                false,
                empty.simulations(),
                empty.seed());
    }
}
