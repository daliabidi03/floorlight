package tn.esprit.floorlight.admin.domain;

import java.util.Optional;

/** Les mesures des services (port ; réalisé par l'API de Prometheus). Vide si Prometheus ne répond pas. */
public interface PlatformMetricsSource {

    Optional<PlatformMetrics> read();
}
