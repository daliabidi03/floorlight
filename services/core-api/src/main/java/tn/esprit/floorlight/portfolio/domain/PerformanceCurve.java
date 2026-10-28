package tn.esprit.floorlight.portfolio.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Performance d'un portefeuille calculée par market-engine (UI-05, F-PRF-01 à 03) : valeur de chaque
 * jour ouvré, rendements par période, indice de référence ramené à la même valeur de départ.
 */
public record PerformanceCurve(
        String referenceCurrency,
        List<ValuePoint> points,
        Benchmark benchmark,
        List<ValuePoint> benchmarkPoints,
        List<PeriodReturn> returns,
        List<PeriodReturn> benchmarkReturns,
        String marketMode,
        List<DataSource> sources,
        boolean hasSyntheticHistory) {

    public PerformanceCurve {
        points = List.copyOf(points);
        benchmarkPoints = List.copyOf(benchmarkPoints);
        returns = List.copyOf(returns);
        benchmarkReturns = List.copyOf(benchmarkReturns);
        sources = List.copyOf(sources);
    }

    public record ValuePoint(LocalDate day, double value) {}

    public record Benchmark(String symbol, String name, boolean isClosestAvailable) {}

    /** Rendement simple : valeur de fin / valeur de début − 1 (F-PRF-02). */
    public record PeriodReturn(
            String period,
            LocalDate startDay,
            double startValue,
            double endValue,
            double simpleReturn,
            boolean isSinceStart) {}

    public record DataSource(
            String code, String name, Optional<String> url, String licence, Optional<Instant> retrievedAt) {}
}
