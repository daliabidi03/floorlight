package tn.esprit.floorlight.commandcenter.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Le pouls des marchés, tel que market-engine le calcule (F-MKT-23 à F-MKT-26, ADR-110 B2) : repris
 * sans rien y changer.
 *
 * @param marketMode le mode du moteur ({@code REAL_DELAYED}, {@code SIMULATED} ou
 *     {@code HISTORICAL_REPLAY}) : hors du réel différé, les mesures portent sur des cours simulés
 */
public record MarketPulse(
        Optional<Instant> measuredAt,
        String marketMode,
        Optional<Regime> regime,
        Breadth breadth,
        Optional<BenchmarkVolatility> benchmarkVolatility,
        int instrumentsFollowed,
        List<PulseIndex> indices,
        List<Mover> movers,
        List<AgendaEvent> agenda,
        List<Source> agendaSources) {

    public MarketPulse {
        indices = List.copyOf(indices);
        movers = List.copyOf(movers);
        agenda = List.copyOf(agenda);
        agendaSources = List.copyOf(agendaSources);
    }

    /** @param direction {@code RISING}, {@code FALLING} ou {@code NEUTRAL} */
    public record Regime(
            String direction,
            Optional<String> strength,
            Optional<String> volatilityLevel,
            int score,
            Optional<Double> advancingShare,
            Optional<Double> indexTrend,
            Optional<Double> volatility,
            List<String> trendSymbols,
            int sessions) {}

    public record Breadth(int advancing, int declining, int unchanged, Optional<Double> advancingShare) {}

    public record BenchmarkVolatility(
            String symbol, String name, double value, LocalDate lastDay, int sessions, boolean hasSyntheticHistory) {}

    /** Un indice, sa variation du jour et ses 20 dernières séances (et la clôture d'avant). */
    public record PulseIndex(Mover item, List<Close> closes) {
        public PulseIndex {
            closes = List.copyOf(closes);
        }
    }

    public record Close(LocalDate day, double close) {}

    /**
     * Un instrument et sa variation du jour.
     *
     * @param provider {@code YAHOO_FINANCE}, {@code BCT}, {@code OFFICIAL_CURVE}… ; vide pour un cours simulé
     * @param relativeVolume activité relative (F-MKT-22) ; vide sans volume publié
     */
    public record Mover(
            String symbol,
            String name,
            Optional<String> assetClass,
            Optional<String> marketCode,
            String unit,
            Optional<String> provider,
            Optional<String> providerName,
            Optional<Double> lastValue,
            Optional<LocalDate> lastDay,
            Optional<Double> changeRatio,
            Optional<Double> relativeVolume,
            boolean hasSyntheticHistory,
            List<Source> sources) {
        public Mover {
            sources = List.copyOf(sources);
        }
    }

    public record AgendaEvent(
            String source,
            String zone,
            String category,
            String title,
            LocalDate day,
            Optional<Instant> startsAt,
            boolean isTentative) {}

    public record Source(
            String code, String name, Optional<String> url, String licence, Optional<Instant> retrievedAt) {}
}
