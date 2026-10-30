package tn.esprit.floorlight.admin.domain;

import java.util.List;

/**
 * Les mesures de Prometheus pour la supervision (ADM-12).
 *
 * @param apiP95LatencySeconds 95e centile des requêtes de l'API au gateway sur 5 minutes, comme le
 *     navigateur les vit (objectif NFR-01 : moins de 300 ms) ; nul sans requête
 */
public record PlatformMetrics(List<ServiceMetrics> services, Double apiP95LatencySeconds) {

    public PlatformMetrics {
        services = List.copyOf(services);
    }
}
