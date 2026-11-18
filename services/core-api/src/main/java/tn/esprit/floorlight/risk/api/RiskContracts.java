package tn.esprit.floorlight.risk.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Currency;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot;
import tn.esprit.floorlight.portfolio.HoldingsSnapshot.Holding;
import tn.esprit.floorlight.risk.application.PortfolioRisk;
import tn.esprit.floorlight.risk.domain.DiversificationAdvice;
import tn.esprit.floorlight.risk.domain.RiskReport;
import tn.esprit.floorlight.risk.domain.RiskReport.BondRisk;
import tn.esprit.floorlight.risk.domain.RiskReport.Diversification;
import tn.esprit.floorlight.risk.domain.RiskReport.DiversificationLevel;
import tn.esprit.floorlight.risk.domain.RiskReport.LargestPosition;
import tn.esprit.floorlight.risk.domain.RiskReport.Loss;
import tn.esprit.floorlight.risk.domain.RiskReport.PortfolioIndicators;
import tn.esprit.floorlight.risk.domain.RiskReport.PositionRisk;
import tn.esprit.floorlight.risk.domain.RiskReport.RiskStatus;
import tn.esprit.floorlight.risk.domain.RiskReport.VarMethod;

/**
 * Contrat du rapport de risque d'un portefeuille (RSK-02, UI-08). Montants en texte décimal,
 * arrondis aux décimales de la devise (CLAUDE.md §9) ; indicateurs statistiques en nombres
 * (rendements, volatilité, ratios : 0.25 = 25 %). Un indicateur vide (null) est impossible à
 * calculer : historique trop court ou série sans variation.
 */
final class RiskContracts {

    private RiskContracts() {}

    record PortfolioRiskResponse(
            UUID portfolioId,
            @Schema(example = "USD") String referenceCurrency,

            @Schema(
                    description =
                            "COMPLETE ; NO_POSITION (que des liquidités) ; HISTORY_TOO_SHORT (moins de 60 séances communes)")
            RiskStatus status,

            @Schema(description = "Niveau de confiance de la VaR et de l'ES", example = "0.95")
            double confidence,

            @Schema(description = "Horizon de la VaR, en jours", example = "1")
            int horizonDays,

            @Schema(description = "Rendements journaliers utilisés, 252 au plus")
            int observations,

            @Schema(
                    description = "Première séance de la fenêtre",
                    types = {"string", "null"},
                    format = "date")
            LocalDate firstDay,

            @Schema(
                    description = "Dernière séance de la fenêtre",
                    types = {"string", "null"},
                    format = "date")
            LocalDate lastDay,

            @Schema(description = "Valeur totale, en devise du portefeuille", example = "100000.00")
            String totalValue,

            @Schema(description = "Faux si un cours ou un taux manque : la position compte pour sa base de coût")
            boolean isValuationComplete,

            RiskExposureResponse exposure,

            @Schema(
                    description = "Rendement simple de la composition actuelle sur la fenêtre",
                    types = {"number", "null"})
            Double periodReturn,

            @Schema(
                    description = "Volatilité annualisée (√252)",
                    types = {"number", "null"})
            Double annualizedVolatility,

            @Schema(
                    description = "Ratio de Sharpe",
                    types = {"number", "null"})
            Double sharpeRatio,

            @Schema(
                    description = "Ratio de Sortino",
                    types = {"number", "null"})
            Double sortinoRatio,

            @Schema(
                    description = "Baisse maximale depuis un sommet, positive",
                    types = {"number", "null"})
            Double maxDrawdown,

            @Schema(
                    description = "Bêta face à l'indice de référence",
                    types = {"number", "null"})
            Double beta,

            @Schema(description = "VaR et Expected Shortfall : historique, paramétrique, Monte Carlo")
            List<LossResponse> losses,

            List<PositionRiskResponse> positions,

            @Schema(description = "Corrélation de chaque paire d'instruments détenus")
            List<CorrelationResponse> correlations,

            @Schema(
                    description = "Valeur des obligations détenues",
                    types = {"string", "null"})
            String bondValue,

            @Schema(
                    description = "Duration modifiée moyenne, pondérée par la valeur",
                    types = {"number", "null"})
            Double bondModifiedDuration,

            @Schema(
                    description = "Perte des obligations pour +1 point de base",
                    types = {"string", "null"})
            String bondDv01,

            @Schema(
                    description = "Perte des obligations pour +1 point de taux",
                    types = {"string", "null"})
            String bondRateShockLoss,

            @Schema(
                    description = "Score de diversification, de 0 à 100 (F-RSK-12)",
                    types = {"integer", "null"})
            Integer diversificationScore,

            @Schema(
                    description = "Faible sous 40, moyen de 40 à 69, bon à partir de 70",
                    types = {"string", "null"},
                    allowableValues = {"LOW", "MEDIUM", "HIGH"})
            DiversificationLevel diversificationLevel,

            @Schema(
                    description = "Classes d'actifs détenues, de 1 à 4",
                    types = {"integer", "null"})
            Integer diversificationAssetClasses,

            @Schema(
                    description = "Moyenne des corrélations des paires de positions",
                    types = {"number", "null"})
            Double diversificationAverageCorrelation,

            @Schema(
                    description = "Part du score due au nombre de positions, sur 50",
                    types = {"number", "null"})
            Double diversificationPositionsPoints,

            @Schema(
                    description = "Part due aux classes d'actifs, sur 25",
                    types = {"number", "null"})
            Double diversificationClassesPoints,

            @Schema(
                    description = "Part due aux corrélations, sur 25",
                    types = {"number", "null"})
            Double diversificationCorrelationPoints,

            @Schema(
                    description = "La position la plus lourde",
                    types = {"string", "null"})
            String largestPositionSymbol,

            @Schema(
                    description = "Sa part de la valeur investie (hors liquidités)",
                    types = {"number", "null"})
            Double largestPositionShare,

            @Schema(description = "Alertes et suggestions de diversification, trois au plus")
            List<String> diversificationAdvice,

            RiskBenchmarkResponse benchmark,

            @Schema(
                    description =
                            "Taux sans risque annuel : taux directeur de la devise ; null : aucun suivi, taux nul",
                    types = {"number", "null"})
            Double riskFreeRate,

            @Schema(
                    description = "Zone de ce taux directeur",
                    types = {"string", "null"},
                    example = "US")
            String riskFreeRateZone,

            @Schema(
                    description = "Période du dernier chiffre publié",
                    types = {"string", "null"},
                    example = "2026-09")
            String riskFreeRatePeriod,

            @Schema(
                    description = "Source de ce chiffre",
                    types = {"string", "null"})
            String riskFreeRateSource,

            @Schema(description = "Mode du moteur de marché", example = "REAL_DELAYED")
            String marketMode,

            @Schema(description = "Vrai si une partie de l'historique est synthétique (badge à l'écran)")
            boolean hasSyntheticHistory,

            List<RiskSourceResponse> sources,

            @Schema(description = "Journées tirées pour la VaR Monte Carlo", example = "10000")
            int simulations,

            @Schema(description = "Graine du tirage : même résultat à chaque calcul")
            long seed,

            @Schema(
                    description =
                            "Répartition par instrument, classe d'actifs, secteur, zone et devise, liquidités comprises (EXT-143)")
            List<AllocationGroupResponse> allocations,

            @Schema(
                    description =
                            "Ratio de diversification (F-RSK-15) : 1 = aucune diversification ; plus il monte, plus"
                                    + " les positions se compensent",
                    types = {"number", "null"})
            Double diversificationRatio,

            @Schema(description = "Les paires de positions les plus corrélées (F-RSK-16)")
            List<CorrelationPairResponse> topCorrelations) {

        static PortfolioRiskResponse from(PortfolioRisk risk) {
            HoldingsSnapshot holdings = risk.holdings();
            RiskReport report = risk.report();
            int decimals = Currency.getInstance(holdings.referenceCurrency()).getDefaultFractionDigits();
            Optional<PortfolioIndicators> indicators = report.portfolio();
            Optional<Diversification> diversification = report.diversification();
            Map<String, BigDecimal> values =
                    holdings.holdings().stream().collect(Collectors.toMap(Holding::symbol, Holding::value));
            return new PortfolioRiskResponse(
                    holdings.portfolioId(),
                    holdings.referenceCurrency(),
                    report.status(),
                    report.confidence(),
                    report.horizonDays(),
                    report.observations(),
                    report.firstDay().orElse(null),
                    report.lastDay().orElse(null),
                    holdings.totalValue().toPlainString(),
                    holdings.isValuationComplete(),
                    RiskExposureResponse.from(report),
                    indicators.map(PortfolioIndicators::periodReturn).orElse(null),
                    indicators
                            .flatMap(PortfolioIndicators::annualizedVolatility)
                            .orElse(null),
                    indicators.flatMap(PortfolioIndicators::sharpeRatio).orElse(null),
                    indicators.flatMap(PortfolioIndicators::sortinoRatio).orElse(null),
                    indicators.map(PortfolioIndicators::maxDrawdown).orElse(null),
                    indicators.flatMap(PortfolioIndicators::beta).orElse(null),
                    indicators
                            .map(found -> found.losses().stream()
                                    .map(loss -> LossResponse.from(loss, decimals))
                                    .toList())
                            .orElse(List.of()),
                    report.positions().stream()
                            .map(position -> PositionRiskResponse.from(
                                    position, values.getOrDefault(position.symbol(), BigDecimal.ZERO), decimals))
                            .toList(),
                    CorrelationResponse.pairsOf(report),
                    report.bonds().map(bonds -> amount(bonds.value(), decimals)).orElse(null),
                    report.bonds().map(RiskReport.BondSummary::modifiedDuration).orElse(null),
                    report.bonds().map(bonds -> amount(bonds.dv01(), decimals)).orElse(null),
                    report.bonds()
                            .map(bonds -> amount(bonds.rateShockLoss(), decimals))
                            .orElse(null),
                    diversification.map(Diversification::score).orElse(null),
                    diversification.map(Diversification::level).orElse(null),
                    diversification.map(Diversification::assetClasses).orElse(null),
                    diversification.flatMap(Diversification::averageCorrelation).orElse(null),
                    diversification.map(Diversification::positionsPoints).orElse(null),
                    diversification.map(Diversification::classesPoints).orElse(null),
                    diversification.map(Diversification::correlationPoints).orElse(null),
                    report.largestPosition().map(LargestPosition::symbol).orElse(null),
                    report.largestPosition()
                            .map(LargestPosition::shareOfInvested)
                            .orElse(null),
                    DiversificationAdvice.of(report),
                    RiskBenchmarkResponse.from(report.benchmark()),
                    report.riskFreeRate().map(RiskReport.RiskFreeRate::rate).orElse(null),
                    report.riskFreeRate().map(RiskReport.RiskFreeRate::zone).orElse(null),
                    report.riskFreeRate().map(RiskReport.RiskFreeRate::period).orElse(null),
                    report.riskFreeRate().map(RiskReport.RiskFreeRate::source).orElse(null),
                    report.marketMode(),
                    report.hasSyntheticHistory(),
                    report.sources().stream().map(RiskSourceResponse::from).toList(),
                    report.simulations(),
                    report.seed(),
                    report.allocations().stream()
                            .map(AllocationGroupResponse::from)
                            .toList(),
                    report.diversificationRatio().orElse(null),
                    report.topCorrelations().stream()
                            .map(pair -> new CorrelationPairResponse(pair.first(), pair.second(), pair.correlation()))
                            .toList());
        }
    }

    /** Une dimension de la répartition, de la part la plus lourde à la plus légère (EXT-143). */
    record AllocationGroupResponse(
            @Schema(example = "SECTOR") RiskReport.AllocationDimension dimension, List<AllocationLineResponse> lines) {

        static AllocationGroupResponse from(RiskReport.AllocationGroup group) {
            return new AllocationGroupResponse(
                    group.dimension(),
                    group.lines().stream()
                            .map(line -> new AllocationLineResponse(line.key(), line.label(), line.weight()))
                            .toList());
        }
    }

    record AllocationLineResponse(
            @Schema(example = "INFORMATION_TECHNOLOGY") String key,

            @Schema(example = "Technologies de l'information")
            String label,

            @Schema(description = "Part de la valeur totale, liquidités comprises")
            double weight) {}

    record CorrelationPairResponse(String first, String second, double correlation) {}

    record RiskExposureResponse(
            @Schema(
                    description = "Σ |valeur des positions| / valeur totale",
                    types = {"number", "null"})
            Double grossExposure,

            @Schema(
                    description = "Σ valeur des positions / valeur totale",
                    types = {"number", "null"})
            Double netExposure,

            @Schema(
                    description = "Concentration (Herfindahl-Hirschman) : Σ part², de 1/n à 1",
                    types = {"number", "null"})
            Double herfindahlIndex,

            @Schema(
                    description = "Nombre de positions de même taille équivalent : 1 / indice",
                    types = {"number", "null"})
            Double effectivePositions) {

        static RiskExposureResponse from(RiskReport report) {
            RiskReport.Exposure exposure = report.exposure();
            return new RiskExposureResponse(
                    exposure.grossExposure().orElse(null),
                    exposure.netExposure().orElse(null),
                    exposure.herfindahlIndex().orElse(null),
                    exposure.effectivePositions().orElse(null));
        }
    }

    record LossResponse(
            VarMethod method,

            @Schema(description = "VaR : perte positive, en devise du portefeuille", example = "1523.40")
            String valueAtRisk,

            @Schema(description = "VaR en part de la valeur totale", example = "0.0152")
            double valueAtRiskRatio,

            @Schema(description = "Expected Shortfall : perte moyenne au-delà de la VaR", example = "2011.75")
            String expectedShortfall,

            double expectedShortfallRatio) {

        static LossResponse from(Loss loss, int decimals) {
            return new LossResponse(
                    loss.method(),
                    amount(loss.valueAtRisk(), decimals),
                    loss.valueAtRiskRatio(),
                    amount(loss.expectedShortfall(), decimals),
                    loss.expectedShortfallRatio());
        }
    }

    record PositionRiskResponse(
            String symbol,
            @Schema(example = "EQUITY") String assetClass,

            @Schema(description = "Valeur du moment, en devise du portefeuille")
            String value,

            @Schema(
                    description = "Part de la valeur totale",
                    types = {"number", "null"})
            Double weight,

            @Schema(types = {"number", "null"}) Double annualizedVolatility,

            @Schema(
                    description = "VaR historique de la position seule",
                    types = {"string", "null"})
            String valueAtRisk,

            @Schema(types = {"number", "null"}) Double beta,

            @Schema(
                    description = "Obligation : rendement actuariel",
                    types = {"number", "null"})
            Double yieldToMaturity,

            @Schema(
                    description = "Obligation : duration de Macaulay, en années",
                    types = {"number", "null"})
            Double macaulayDuration,

            @Schema(
                    description = "Obligation : duration modifiée",
                    types = {"number", "null"})
            Double modifiedDuration,

            @Schema(
                    description = "Obligation : perte pour +1 point de base",
                    types = {"string", "null"})
            String dv01,

            @Schema(
                    description = "Obligation : perte pour +1 point de taux",
                    types = {"string", "null"})
            String rateShockLoss) {

        static PositionRiskResponse from(PositionRisk position, BigDecimal value, int decimals) {
            Optional<BondRisk> bond = position.bond();
            return new PositionRiskResponse(
                    position.symbol(),
                    position.assetClass(),
                    value.toPlainString(),
                    position.weight().orElse(null),
                    position.annualizedVolatility().orElse(null),
                    position.valueAtRisk().map(loss -> amount(loss, decimals)).orElse(null),
                    position.beta().orElse(null),
                    bond.map(BondRisk::yieldToMaturity).orElse(null),
                    bond.map(BondRisk::macaulayDuration).orElse(null),
                    bond.map(BondRisk::modifiedDuration).orElse(null),
                    bond.map(found -> amount(found.dv01(), decimals)).orElse(null),
                    bond.map(found -> amount(found.rateShockLoss(), decimals)).orElse(null));
        }
    }

    record CorrelationResponse(
            String first,
            String second,

            @Schema(
                    description = "De -1 à 1 ; null : une des séries ne varie pas",
                    types = {"number", "null"})
            Double coefficient) {

        /** Chaque paire une seule fois (la matrice est symétrique, sa diagonale vaut 1). */
        static List<CorrelationResponse> pairsOf(RiskReport report) {
            List<CorrelationResponse> pairs = new ArrayList<>();
            report.correlations().ifPresent(correlations -> {
                List<String> symbols = correlations.symbols();
                for (int row = 0; row < symbols.size(); row++) {
                    for (int column = row + 1; column < symbols.size(); column++) {
                        pairs.add(new CorrelationResponse(
                                symbols.get(row),
                                symbols.get(column),
                                correlations.matrix().get(row).get(column)));
                    }
                }
            });
            return pairs;
        }
    }

    record RiskBenchmarkResponse(
            @Schema(example = "SPX") String symbol,
            String name,

            @Schema(description = "Vrai : pas d'indice suivi dans la devise du portefeuille, le plus proche")
            boolean isClosestAvailable) {

        static RiskBenchmarkResponse from(RiskReport.Benchmark benchmark) {
            return new RiskBenchmarkResponse(benchmark.symbol(), benchmark.name(), benchmark.isClosestAvailable());
        }
    }

    record RiskSourceResponse(
            String code,
            String name,
            @Schema(types = {"string", "null"}) String url,
            String licence,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant retrievedAt) {

        static RiskSourceResponse from(RiskReport.DataSource source) {
            return new RiskSourceResponse(
                    source.code(),
                    source.name(),
                    source.url().orElse(null),
                    source.licence(),
                    source.retrievedAt().orElse(null));
        }
    }

    /** Une estimation en montant, arrondie aux décimales de la devise (au plus proche pair). */
    static String amount(double value, int decimals) {
        return BigDecimal.valueOf(value)
                .setScale(decimals, RoundingMode.HALF_EVEN)
                .toPlainString();
    }
}
