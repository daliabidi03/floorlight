package tn.esprit.floorlight.portfolio.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Currency;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import tn.esprit.floorlight.portfolio.application.PortfolioPerformance;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve;
import tn.esprit.floorlight.portfolio.domain.PerformanceCurve.PeriodReturn;

/**
 * Contrat de la performance d'un portefeuille (UI-05). Valeurs en texte décimal, arrondies aux
 * décimales de la devise (au plus proche pair) ; rendements en nombres (0,029 = +2,9 %).
 */
final class PerformanceContracts {

    private PerformanceContracts() {}

    record ValuePointResponse(
            LocalDate day, @Schema(example = "10290.00") String value) {}

    record BenchmarkResponse(
            @Schema(example = "SPX") String symbol,
            @Schema(example = "S&P 500") String name,

            @Schema(description = "Vrai : pas d'indice dans la devise du portefeuille, le plus proche est pris")
            boolean isClosestAvailable) {}

    record PeriodPerformanceResponse(
            @Schema(
                    allowableValues = {
                        "ONE_DAY",
                        "ONE_WEEK",
                        "ONE_MONTH",
                        "THREE_MONTHS",
                        "YEAR_TO_DATE",
                        "ONE_YEAR",
                        "FIVE_YEARS",
                        "SINCE_START"
                    })
            String period,

            @Schema(description = "Jour de la valeur de départ")
            LocalDate startDay,

            @Schema(description = "Rendement simple du portefeuille (F-PRF-02)", example = "0.029")
            double portfolioReturn,

            @Schema(
                    description = "Variation de la valeur du portefeuille sur la période : valeur de fin − valeur"
                            + " de début, chacune arrondie comme les points de la courbe (F-PRF-02)",
                    example = "290.12")
            String valueChange,

            @Schema(
                    description = "Rendement de l'indice sur la même période",
                    types = {"number", "null"})
            Double benchmarkReturn,

            @Schema(description = "Vrai : la période dépasse l'âge du portefeuille, le calcul part de son premier jour")
            boolean isSinceStart) {}

    record PerformanceSourceResponse(
            String code,
            String name,
            @Schema(types = {"string", "null"}) String url,
            String licence,

            @Schema(
                    types = {"string", "null"},
                    format = "date-time")
            Instant retrievedAt) {}

    record PortfolioPerformanceResponse(
            @Schema(example = "USD") String referenceCurrency,

            @Schema(description = "Valeur de chaque jour ouvré, depuis l'ouverture ou la dernière réinitialisation")
            List<ValuePointResponse> points,

            BenchmarkResponse benchmark,

            @Schema(description = "L'indice ramené à la valeur du portefeuille au premier jour (F-PRF-03)")
            List<ValuePointResponse> benchmarkPoints,

            List<PeriodPerformanceResponse> returns,

            @Schema(description = "P&L réalisé des positions ouvertes depuis la réinitialisation", example = "120.00")
            String realizedPnl,

            @Schema(description = "P&L latent des positions ouvertes, frais d'achat compris", example = "-35.50")
            String unrealizedPnl,

            @Schema(description = "Faux : un cours ou un taux manque, une position n'est pas comptée")
            boolean isUnrealizedComplete,

            @Schema(example = "REAL_DELAYED") String marketMode,
            List<PerformanceSourceResponse> sources,
            boolean hasSyntheticHistory) {

        static PortfolioPerformanceResponse from(PortfolioPerformance performance) {
            PerformanceCurve curve = performance.curve();
            int decimals = Currency.getInstance(curve.referenceCurrency()).getDefaultFractionDigits();
            Function<PerformanceCurve.ValuePoint, ValuePointResponse> point = found -> new ValuePointResponse(
                    found.day(), rounded(found.value(), decimals).toPlainString());
            Map<String, PeriodReturn> benchmarkReturns = curve.benchmarkReturns().stream()
                    .collect(Collectors.toMap(PeriodReturn::period, Function.identity()));
            return new PortfolioPerformanceResponse(
                    curve.referenceCurrency(),
                    curve.points().stream().map(point).toList(),
                    new BenchmarkResponse(
                            curve.benchmark().symbol(),
                            curve.benchmark().name(),
                            curve.benchmark().isClosestAvailable()),
                    curve.benchmarkPoints().stream().map(point).toList(),
                    curve.returns().stream()
                            .map(result -> new PeriodPerformanceResponse(
                                    result.period(),
                                    result.startDay(),
                                    result.simpleReturn(),
                                    rounded(result.endValue(), decimals)
                                            .subtract(rounded(result.startValue(), decimals))
                                            .toPlainString(),
                                    benchmarkReturns.containsKey(result.period())
                                            ? benchmarkReturns
                                                    .get(result.period())
                                                    .simpleReturn()
                                            : null,
                                    result.isSinceStart()))
                            .toList(),
                    amount(performance.realizedPnl(), decimals),
                    amount(performance.unrealizedPnl(), decimals),
                    performance.isUnrealizedComplete(),
                    curve.marketMode(),
                    curve.sources().stream()
                            .map(source -> new PerformanceSourceResponse(
                                    source.code(),
                                    source.name(),
                                    source.url().orElse(null),
                                    source.licence(),
                                    source.retrievedAt().orElse(null)))
                            .toList(),
                    curve.hasSyntheticHistory());
        }

        /** Une valeur de la courbe aux décimales de la devise, au plus proche pair. */
        private static BigDecimal rounded(double value, int decimals) {
            return BigDecimal.valueOf(value).setScale(decimals, RoundingMode.HALF_EVEN);
        }

        private static String amount(BigDecimal value, int decimals) {
            return value.setScale(decimals, RoundingMode.HALF_EVEN).toPlainString();
        }
    }
}
