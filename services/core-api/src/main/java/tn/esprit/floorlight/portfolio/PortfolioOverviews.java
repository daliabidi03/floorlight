package tn.esprit.floorlight.portfolio;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Le portefeuille d'un apprenant vu d'un coup d'œil (Command Center, EXT-243, B.3) : les mêmes
 * lectures que la page Portefeuilles (valeur, liquidités, positions, répartition, performance),
 * pour son propriétaire seulement.
 */
public interface PortfolioOverviews {

    /** Ses portefeuilles, du plus ancien au plus récent. */
    List<PortfolioChoice> portfoliosOf(UUID ownerId, Set<String> roles);

    /** Vide si le portefeuille n'est pas le sien. */
    Optional<PortfolioOverview> overviewOf(UUID ownerId, Set<String> roles, UUID portfolioId);

    record PortfolioChoice(UUID id, String name, String referenceCurrency, String kind) {}

    /**
     * Montants dans la devise de référence du portefeuille.
     *
     * @param exposure parts de la valeur par classe d'actifs, liquidités ({@code CASH}) comprises
     * @param performance vide si le calcul de la performance est indisponible
     */
    record PortfolioOverview(
            PortfolioChoice portfolio,
            BigDecimal totalValue,
            BigDecimal cash,
            BigDecimal initialCapital,
            BigDecimal investedValue,
            boolean isValuationComplete,
            List<ExposureShare> exposure,
            List<HeldPosition> positions,
            Optional<PerformanceGlance> performance) {
        public PortfolioOverview {
            exposure = List.copyOf(exposure);
            positions = List.copyOf(positions);
        }
    }

    /** @param share part de la valeur totale, de 0 à 1 */
    record ExposureShare(String assetClass, BigDecimal share) {}

    record HeldPosition(
            String symbol,
            String assetClass,
            BigDecimal quantity,
            Optional<BigDecimal> lastPrice,
            Optional<BigDecimal> marketValue) {}

    /**
     * La variation du jour et la courbe de valeur face à l'indice de référence.
     *
     * @param dayChange variation du jour (F-PRF-02), depuis la clôture de la veille ou l'ouverture
     * @param benchmarkSymbol indice de référence de la courbe (S&P 500, ou le plus proche disponible)
     */
    record PerformanceGlance(
            Optional<DayChange> dayChange,
            List<ValuePoint> curve,
            String benchmarkSymbol,
            String benchmarkName,
            List<ValuePoint> benchmarkCurve,
            String marketMode,
            boolean hasSyntheticHistory) {
        public PerformanceGlance {
            curve = List.copyOf(curve);
            benchmarkCurve = List.copyOf(benchmarkCurve);
        }
    }

    record DayChange(
            LocalDate startDay, boolean isSinceStart, double startValue, double endValue, double simpleReturn) {}

    record ValuePoint(LocalDate day, double value) {}
}
