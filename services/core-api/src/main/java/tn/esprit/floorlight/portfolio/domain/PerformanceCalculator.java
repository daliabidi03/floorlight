package tn.esprit.floorlight.portfolio.domain;

import java.math.BigDecimal;
import java.util.List;

/** Calcul de la performance, fait par market-engine (ADR-012 D19). */
public interface PerformanceCalculator {

    /**
     * @param openingValue le capital avant tout ordre, à l'ouverture ou à la dernière réinitialisation :
     *     départ des périodes plus longues que le portefeuille (F-PRF-02)
     * @param states l'état de fin de chaque journée, depuis l'ouverture ou la réinitialisation
     */
    PerformanceCurve curve(String referenceCurrency, BigDecimal openingValue, List<DayState> states);

    /** market-engine ne répond pas, ou pas à temps. */
    final class PerformanceUnavailable extends RuntimeException {

        public PerformanceUnavailable(String message, Throwable cause) {
            super(message, cause);
        }
    }
}
