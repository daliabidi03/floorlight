package tn.esprit.floorlight.risk.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Indicateurs de risque d'un portefeuille tel qu'il est aujourd'hui (RSK-02, UI-08 ;
 * docs/formules.md F-RSK-01 à F-RSK-10), sur les 252 dernières séances communes à ses instruments,
 * au niveau de confiance de 95 % et à l'horizon d'un jour.
 *
 * <p>Estimations statistiques en nombres à virgule flottante (CLAUDE.md §9) ; les montants sont
 * arrondis aux décimales de la devise au moment de l'affichage. Un indicateur vide est impossible à
 * calculer (historique trop court, aucune variation) : jamais une valeur inventée.
 *
 * @param observations rendements journaliers utilisés
 * @param marketMode mode du moteur de marché (Simulé, Rejeu historique, Réel différé)
 * @param hasSyntheticHistory vrai si une partie de l'historique est synthétique (badge à l'écran)
 * @param simulations journées tirées pour la VaR Monte Carlo
 * @param seed graine de ce tirage : le même calcul donne le même résultat
 */
public record RiskReport(
        RiskStatus status,
        double confidence,
        int horizonDays,
        int observations,
        Optional<LocalDate> firstDay,
        Optional<LocalDate> lastDay,
        Exposure exposure,
        Optional<PortfolioIndicators> portfolio,
        List<PositionRisk> positions,
        Optional<Correlations> correlations,
        Optional<BondSummary> bonds,
        Optional<Diversification> diversification,
        Optional<LargestPosition> largestPosition,
        Benchmark benchmark,
        Optional<RiskFreeRate> riskFreeRate,
        String marketMode,
        List<DataSource> sources,
        boolean hasSyntheticHistory,
        int simulations,
        long seed) {

    public RiskReport {
        positions = List.copyOf(positions);
        sources = List.copyOf(sources);
    }

    public enum RiskStatus {
        COMPLETE,
        NO_POSITION,
        HISTORY_TOO_SHORT
    }

    public enum VarMethod {
        HISTORICAL,
        PARAMETRIC,
        MONTE_CARLO
    }

    /** Une VaR et son Expected Shortfall : montants positifs = pertes, et leur part de la valeur. */
    public record Loss(
            VarMethod method,
            double valueAtRisk,
            double valueAtRiskRatio,
            double expectedShortfall,
            double expectedShortfallRatio) {}

    public record PortfolioIndicators(
            double periodReturn,
            Optional<Double> annualizedVolatility,
            Optional<Double> sharpeRatio,
            Optional<Double> sortinoRatio,
            double maxDrawdown,
            Optional<Double> beta,
            List<Loss> losses) {

        public PortfolioIndicators {
            losses = List.copyOf(losses);
        }
    }

    public record Exposure(
            Optional<Double> grossExposure,
            Optional<Double> netExposure,
            Optional<Double> herfindahlIndex,
            Optional<Double> effectivePositions) {}

    public record BondRisk(
            double yieldToMaturity,
            double macaulayDuration,
            double modifiedDuration,
            double dv01,
            double rateShockLoss) {}

    public record PositionRisk(
            String symbol,
            String assetClass,
            double value,
            Optional<Double> weight,
            Optional<Double> annualizedVolatility,
            Optional<Double> valueAtRisk,
            Optional<Double> beta,
            Optional<BondRisk> bond) {}

    public record BondSummary(double value, double modifiedDuration, double dv01, double rateShockLoss) {}

    public enum DiversificationLevel {
        LOW,
        MEDIUM,
        HIGH
    }

    /**
     * Score de diversification (F-RSK-12) et ses trois parts : positions (sur 50), classes d'actifs
     * (sur 25), corrélation (sur 25).
     */
    public record Diversification(
            int score,
            DiversificationLevel level,
            double effectivePositions,
            int assetClasses,
            Optional<Double> averageCorrelation,
            double positionsPoints,
            double classesPoints,
            double correlationPoints) {}

    /** La position la plus lourde, en part de la valeur investie (hors liquidités). */
    public record LargestPosition(String symbol, double shareOfInvested) {}

    public record Correlations(List<String> symbols, List<List<Double>> matrix) {}

    public record Benchmark(String symbol, String name, boolean isClosestAvailable) {}

    /** Taux directeur de la banque centrale de la devise du portefeuille. */
    public record RiskFreeRate(double rate, String zone, String period, String source) {}

    public record DataSource(
            String code, String name, Optional<String> url, String licence, Optional<Instant> retrievedAt) {}
}
