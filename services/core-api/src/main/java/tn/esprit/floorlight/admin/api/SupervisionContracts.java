package tn.esprit.floorlight.admin.api;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;
import java.util.List;
import tn.esprit.floorlight.admin.domain.DatabaseHealth;
import tn.esprit.floorlight.admin.domain.PlatformMetrics;
import tn.esprit.floorlight.admin.domain.PlatformSupervision;
import tn.esprit.floorlight.admin.domain.ServiceMetrics;
import tn.esprit.floorlight.admin.domain.SourceState;
import tn.esprit.floorlight.admin.domain.SourceStatus;

/** Contrats de l'écran « Supervision » (ADM-12) : mesures statistiques, en nombres. */
final class SupervisionContracts {

    /** Objectif de NFR-01 : 95e centile de l'API sous 300 ms. */
    static final int API_LATENCY_TARGET_MILLISECONDS = 300;

    private static final double MILLISECONDS_PER_SECOND = 1000.0;

    private SupervisionContracts() {}

    record ServiceMetricsResponse(
            @Schema(example = "core-api") String job,
            boolean isUp,

            @Schema(description = "Part des relevés des dernières 24 h où il répondait (0 à 1)", nullable = true)
            Double availability24h,

            @Schema(nullable = true) Double requestsPerSecond,

            @Schema(description = "Part des réponses 5xx sur 5 minutes (0 à 1)", nullable = true)
            Double errorRatio,

            @Schema(description = "95e centile sur 5 minutes", nullable = true)
            Double p95LatencyMilliseconds) {

        static ServiceMetricsResponse of(ServiceMetrics metrics) {
            return new ServiceMetricsResponse(
                    metrics.job(),
                    metrics.isUp(),
                    metrics.availability24h(),
                    metrics.requestsPerSecond(),
                    metrics.errorRatio(),
                    milliseconds(metrics.p95LatencySeconds()));
        }
    }

    record SupervisionMetricsResponse(
            @Schema(description = "Faux si Prometheus ne répond pas : aucune mesure ci-dessous")
            boolean isAvailable,

            List<ServiceMetricsResponse> services,

            @Schema(description = "95e centile de l'API au gateway sur 5 minutes", nullable = true)
            Double apiP95LatencyMilliseconds,

            @Schema(example = "300") int apiLatencyTargetMilliseconds) {

        static SupervisionMetricsResponse of(PlatformMetrics metrics) {
            if (metrics == null) {
                return new SupervisionMetricsResponse(false, List.of(), null, API_LATENCY_TARGET_MILLISECONDS);
            }
            return new SupervisionMetricsResponse(
                    true,
                    metrics.services().stream().map(ServiceMetricsResponse::of).toList(),
                    milliseconds(metrics.apiP95LatencySeconds()),
                    API_LATENCY_TARGET_MILLISECONDS);
        }
    }

    record SourceStatusResponse(
            @Schema(example = "YAHOO_FINANCE") String code,
            String name,
            SourceState state,
            @Schema(nullable = true) Instant lastSuccessAt,
            @Schema(nullable = true) String detail,

            @Schema(nullable = true, description = "Instruments couverts par ce fournisseur (EXT-57)")
            Integer instruments,

            @Schema(nullable = true, description = "Parmi eux, ceux qui ont un vrai cours publié")
            Integer realPrices) {

        static SourceStatusResponse of(SourceStatus source) {
            return new SourceStatusResponse(
                    source.code(),
                    source.name(),
                    source.state(),
                    source.lastSuccessAt(),
                    source.detail(),
                    source.instruments(),
                    source.realPrices());
        }
    }

    record SlowQueryResponse(
            String role,
            long calls,
            double meanMilliseconds,
            double maxMilliseconds,
            double totalMilliseconds,

            @Schema(description = "Texte normalisé, sans les valeurs, raccourci")
            String query) {}

    record PartitionRowsResponse(String partition, long rows) {}

    record SupervisionDatabaseResponse(
            long sizeBytes,

            @Schema(description = "Faux sans pg_stat_statements (ou sans droit de le lire)")
            boolean isQueryTrackingAvailable,

            List<SlowQueryResponse> slowQueries,

            @Schema(description = "Lignes de chaque partition par défaut, qui doit rester vide (ADR-018)")
            List<PartitionRowsResponse> defaultPartitionRows) {

        static SupervisionDatabaseResponse of(DatabaseHealth database) {
            return new SupervisionDatabaseResponse(
                    database.sizeBytes(),
                    database.isQueryTrackingAvailable(),
                    database.slowQueries().stream()
                            .map(query -> new SlowQueryResponse(
                                    query.role(),
                                    query.calls(),
                                    query.meanMilliseconds(),
                                    query.maxMilliseconds(),
                                    query.totalMilliseconds(),
                                    query.query()))
                            .toList(),
                    database.defaultPartitionRows().stream()
                            .map(partition -> new PartitionRowsResponse(partition.partition(), partition.rows()))
                            .toList());
        }
    }

    record SupervisionResponse(
            SupervisionMetricsResponse metrics,
            List<SourceStatusResponse> sources,
            SupervisionDatabaseResponse database,
            Instant checkedAt) {

        static SupervisionResponse of(PlatformSupervision supervision) {
            return new SupervisionResponse(
                    SupervisionMetricsResponse.of(supervision.metrics()),
                    supervision.sources().stream().map(SourceStatusResponse::of).toList(),
                    SupervisionDatabaseResponse.of(supervision.database()),
                    supervision.checkedAt());
        }
    }

    private static Double milliseconds(Double seconds) {
        return seconds == null ? null : seconds * MILLISECONDS_PER_SECOND;
    }
}
