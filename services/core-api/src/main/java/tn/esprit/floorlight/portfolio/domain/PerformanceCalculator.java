package tn.esprit.floorlight.portfolio.domain;

import java.util.List;

/** Calcul de la performance, fait par market-engine (ADR-012 D19). */
public interface PerformanceCalculator {

    PerformanceCurve curve(String referenceCurrency, List<DayState> states);

    /** market-engine ne répond pas, ou pas à temps. */
    final class PerformanceUnavailable extends RuntimeException {

        public PerformanceUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
