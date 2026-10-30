package tn.esprit.floorlight.admin.domain;

import java.time.Instant;
import java.util.List;

/**
 * La plateforme vue par la supervision (ADM-12) : mesures des services, sources de données, base.
 *
 * @param metrics nul si Prometheus ne répond pas
 */
public record PlatformSupervision(
        PlatformMetrics metrics, List<SourceStatus> sources, DatabaseHealth database, Instant checkedAt) {

    public PlatformSupervision {
        sources = List.copyOf(sources);
    }
}
