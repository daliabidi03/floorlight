package tn.esprit.floorlight.commandcenter.domain;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * « Votre position » (EXT-243, B.3) : le portefeuille affiché, et ceux qu'on peut choisir.
 * Montants dans la devise de référence du portefeuille.
 */
public record PositionGlance(List<PortfolioChoice> portfolios, Optional<ActivePortfolio> active) {

    public PositionGlance {
        portfolios = List.copyOf(portfolios);
    }

    public record PortfolioChoice(UUID id, String name, String referenceCurrency, String kind) {}

    /**
     * @param exposure parts de la valeur par classe d'actifs, liquidités ({@code CASH}) comprises
     * @param dayChange variation du jour (F-PRF-02) ; vide si la performance est indisponible
     * @param curve valeur du portefeuille, séance par séance
     * @param benchmarkCurve l'indice de référence sur les mêmes séances
     * @param valueAtRisk VaR historique (positive = perte) ; vide sans historique assez long
     */
    public record ActivePortfolio(
            PortfolioChoice portfolio,
            BigDecimal totalValue,
            BigDecimal cash,
            BigDecimal initialCapital,
            BigDecimal investedValue,
            boolean isValuationComplete,
            int positionCount,
            int assetClassCount,
            List<ExposureShare> exposure,
            Optional<DayChange> dayChange,
            List<ValuePoint> curve,
            Optional<String> benchmarkSymbol,
            Optional<String> benchmarkName,
            List<ValuePoint> benchmarkCurve,
            Optional<ValueAtRisk> valueAtRisk,
            String marketMode,
            boolean hasSyntheticHistory) {
        public ActivePortfolio {
            exposure = List.copyOf(exposure);
            curve = List.copyOf(curve);
            benchmarkCurve = List.copyOf(benchmarkCurve);
        }
    }

    public record ExposureShare(String assetClass, BigDecimal share) {}

    public record DayChange(
            LocalDate startDay, boolean isSinceStart, double startValue, double endValue, double simpleReturn) {}

    public record ValuePoint(LocalDate day, double value) {}

    /** @param confidence 0,95 pour 95 % ; @param horizonDays 1 pour un jour */
    /** La VaR historique et la nature de ses cours : leur mode (réel différé, simulé, rejoué) et un historique synthétique. */
    public record ValueAtRisk(
            double confidence,
            int horizonDays,
            double amount,
            double ratio,
            Optional<LocalDate> lastDay,
            String marketMode,
            boolean hasSyntheticHistory) {}
}
