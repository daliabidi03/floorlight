package tn.esprit.floorlight.support;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import tn.esprit.floorlight.portfolio.domain.DayState;
import tn.esprit.floorlight.portfolio.domain.PerformanceCalculator;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve.Benchmark;

/**
 * Calcul de la performance des tests : market-engine (et ses formules, testées de son côté) ne
 * tourne pas. Garde les états de fin de journée reçus ; répond la courbe prévue, ou une panne.
 */
public class ScriptedPerformanceCalculator implements PerformanceCalculator {

    private final AtomicReference<List<DayState>> lastStates = new AtomicReference<>();
    private final AtomicReference<BigDecimal> lastOpeningValue = new AtomicReference<>();
    private final AtomicReference<PerformanceCurve> nextCurve = new AtomicReference<>();
    private volatile boolean isUnavailable;
    private volatile boolean wasAskedInATransaction;

    @Override
    public PerformanceCurve curve(String referenceCurrency, BigDecimal openingValue, List<DayState> states) {
        lastStates.set(List.copyOf(states));
        wasAskedInATransaction = TransactionSynchronizationManager.isActualTransactionActive();
        lastOpeningValue.set(openingValue);
        if (isUnavailable) {
            throw new PerformanceUnavailable("panne simulée", null);
        }
        PerformanceCurve planned = nextCurve.get();
        return planned != null ? planned : emptyCurve(referenceCurrency);
    }

    public void thenAnswer(PerformanceCurve curve) {
        nextCurve.set(curve);
    }

    public void setUnavailable(boolean isUnavailable) {
        this.isUnavailable = isUnavailable;
    }

    public Optional<List<DayState>> lastStates() {
        return Optional.ofNullable(lastStates.get());
    }

    /** La valeur d'ouverture envoyée avec les derniers états. */
    public Optional<BigDecimal> lastOpeningValue() {
        return Optional.ofNullable(lastOpeningValue.get());
    }

    /** Vrai si le dernier appel est arrivé pendant une transaction, donc avec une connexion tenue. */
    public boolean wasAskedInATransaction() {
        return wasAskedInATransaction;
    }

    public void reset() {
        wasAskedInATransaction = false;
        lastStates.set(null);
        lastOpeningValue.set(null);
        nextCurve.set(null);
        isUnavailable = false;
    }

    /** Aucune journée valorisée. */
    public static PerformanceCurve emptyCurve(String referenceCurrency) {
        return new PerformanceCurve(
                referenceCurrency,
                List.<PerformanceCurve.ValuePoint>of(),
                new Benchmark("SPX", "S&P 500", false),
                List.of(),
                List.of(),
                List.of(),
                "SIMULATED",
                List.of(),
                false);
    }

    /** Deux journées, un rendement depuis le début, et l'indice. */
    public static PerformanceCurve twoDays(String referenceCurrency) {
        return new PerformanceCurve(
                referenceCurrency,
                List.of(
                        new PerformanceCurve.ValuePoint(LocalDate.of(2026, 10, 27), 10_000.0),
                        new PerformanceCurve.ValuePoint(LocalDate.of(2026, 10, 28), 10_290.125)),
                new Benchmark("SPX", "S&P 500", false),
                List.of(
                        new PerformanceCurve.ValuePoint(LocalDate.of(2026, 10, 27), 10_000.0),
                        new PerformanceCurve.ValuePoint(LocalDate.of(2026, 10, 28), 10_200.0)),
                List.of(new PerformanceCurve.PeriodReturn(
                        "SINCE_START", LocalDate.of(2026, 10, 27), 10_000.0, 10_290.125, 0.0290125, true)),
                List.of(new PerformanceCurve.PeriodReturn(
                        "SINCE_START", LocalDate.of(2026, 10, 27), 10_000.0, 10_200.0, 0.02, true)),
                "REAL_DELAYED",
                List.of(),
                true);
    }
}
